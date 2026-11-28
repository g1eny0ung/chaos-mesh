// Copyright 2021 Chaos Mesh Authors.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//

package gcp

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"net"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/go-logr/logr"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"gorm.io/gorm"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
)

const (
	loginLifetime   = 10 * time.Minute
	sessionLifetime = 24 * time.Hour
	providerTimeout = 10 * time.Second
)

type Service struct {
	oauth         oauth2.Config
	db            *gorm.DB
	cipher        cipher.AEAD
	logger        logr.Logger
	apiPath       string
	landing       string
	secure        bool
	loginCookie   string
	sessionCookie string
}

// NewService configures Google OAuth and its shared session store.
func NewService(conf *config.ChaosDashboardConfig, logger logr.Logger, db *gorm.DB) (*Service, error) {
	root, err := url.Parse(conf.RootURL)
	if err != nil {
		return nil, err
	}
	if !conf.SecurityMode || !conf.GcpSecurityMode {
		return &Service{}, nil
	}
	host := root.Hostname()
	loopback := strings.EqualFold(host, "localhost") || net.ParseIP(host).IsLoopback()
	if host == "" || root.User != nil || root.RawQuery != "" || root.ForceQuery || root.Fragment != "" ||
		(root.Scheme != "https" && !(root.Scheme == "http" && loopback)) {
		return nil, errors.New("GCP OAuth requires an HTTPS dashboard root URL, or HTTP on loopback")
	}
	if conf.GcpClientID == "" || conf.GcpClientSecret == "" {
		return nil, errors.New("GCP OAuth requires a Google client ID and client secret")
	}

	key, err := hkdf.Key(sha256.New, []byte(conf.GcpClientSecret), nil, "chaos-dashboard/gcp-session/v1", 32)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	aead, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, err
	}
	if err := db.AutoMigrate(&gcpLogin{}, &gcpSession{}); err != nil {
		return nil, err
	}

	root.Path = strings.TrimSuffix(path.Clean("/"+root.Path), "/") + "/"
	root.RawPath = ""
	cookiePrefix := ""
	if root.Scheme == "https" {
		cookiePrefix = "__Secure-"
	}
	return &Service{
		oauth: oauth2.Config{
			ClientID:     conf.GcpClientID,
			ClientSecret: conf.GcpClientSecret,
			RedirectURL:  root.JoinPath("api/auth/gcp/callback").String(),
			// GKE authenticates the token. IAM and Kubernetes RBAC authorize experiment writes.
			Scopes: []string{
				"https://www.googleapis.com/auth/userinfo.email",
				"https://www.googleapis.com/auth/container.read-only",
			},
			Endpoint: google.Endpoint,
		},
		db:            db,
		cipher:        aead,
		logger:        logger.WithName("gcp auth api"),
		apiPath:       root.JoinPath("api").EscapedPath(),
		landing:       root.EscapedPath(),
		secure:        root.Scheme == "https",
		loginCookie:   cookiePrefix + "gcp_login",
		sessionCookie: cookiePrefix + "gcp_session",
	}, nil
}

// Register mounts the login endpoints and authenticates subsequent API routes.
func Register(r *gin.RouterGroup, s *Service, conf *config.ChaosDashboardConfig) {
	if !conf.SecurityMode || !conf.GcpSecurityMode {
		return
	}

	endpoint := r.Group("/auth/gcp", func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Header("Referrer-Policy", "no-referrer")
		c.Next()
	})
	endpoint.GET("/redirect", s.handleRedirect)
	endpoint.GET("/callback", s.authCallback)
	endpoint.GET("/session", s.sessionStatus)
	endpoint.GET("/account", s.account)
	endpoint.POST("/logout", s.logout)
	r.Use(s.Middleware)
}

func (s *Service) handleRedirect(c *gin.Context) {
	state, verifier := rand.Text(), oauth2.GenerateVerifier()
	db := s.db.WithContext(c.Request.Context())
	s.cleanupExpired(db)
	login := gcpLogin{ID: digest(state + "." + verifier), ExpiresAt: time.Now().Add(loginLifetime).Unix()}
	if err := db.Create(&login).Error; err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}

	s.setCookie(c, s.loginCookie, verifier, int(loginLifetime.Seconds()))
	c.Redirect(http.StatusFound, s.oauth.AuthCodeURL(state, oauth2.AccessTypeOffline, oauth2.ApprovalForce, oauth2.S256ChallengeOption(verifier)))
}

func (s *Service) authCallback(c *gin.Context) {
	verifier, err := c.Cookie(s.loginCookie)
	state := c.Query("state")
	if err != nil || verifier == "" || state == "" {
		authError(c, http.StatusBadRequest)
		return
	}
	ctx := c.Request.Context()
	db := s.db.WithContext(ctx)
	consumed := db.Where("id = ? AND expires_at > ?", digest(state+"."+verifier), time.Now().Unix()).Delete(&gcpLogin{})
	if consumed.Error != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	if consumed.RowsAffected != 1 {
		authError(c, http.StatusBadRequest)
		return
	}
	s.setCookie(c, s.loginCookie, "", -1)
	code := c.Query("code")
	if code == "" || c.Query("error") != "" {
		authError(c, http.StatusBadRequest)
		return
	}

	providerCtx, cancel := context.WithTimeout(ctx, providerTimeout)
	defer cancel()
	token, err := s.oauth.Exchange(providerCtx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		if invalidGrant(err) {
			authError(c, http.StatusUnauthorized)
		} else {
			authError(c, http.StatusServiceUnavailable)
		}
		return
	}

	sessionID := rand.Text()
	session := gcpSession{ID: digest(sessionID), ExpiresAt: time.Now().Add(sessionLifetime).Unix()}
	session.Token, err = s.encryptToken(session.ID, token)
	if err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	previous, _ := c.Cookie(s.sessionCookie)
	err = db.Transaction(func(tx *gorm.DB) error {
		if previous != "" {
			if err := tx.Delete(&gcpSession{}, "id = ?", digest(previous)).Error; err != nil {
				return err
			}
		}
		return tx.Create(&session).Error
	})
	if err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}

	s.setCookie(c, s.sessionCookie, sessionID, int(sessionLifetime.Seconds()))
	c.Redirect(http.StatusFound, s.landing)
}

func (s *Service) setCookie(c *gin.Context, name, value string, maxAge int) {
	cookiePath := s.apiPath
	if name == s.loginCookie {
		cookiePath += "/auth/gcp"
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name: name, Value: value, Path: cookiePath, MaxAge: maxAge,
		HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteLaxMode,
	})
}

func (s *Service) logout(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != "gcp" {
		authError(c, http.StatusForbidden)
		return
	}
	if sessionID, err := c.Cookie(s.sessionCookie); err == nil && sessionID != "" {
		if err := s.db.WithContext(c.Request.Context()).Delete(&gcpSession{}, "id = ?", digest(sessionID)).Error; err != nil {
			authError(c, http.StatusServiceUnavailable)
			return
		}
	}
	s.setCookie(c, s.sessionCookie, "", -1)
	s.setCookie(c, s.loginCookie, "", -1)
	c.Status(http.StatusNoContent)
}
