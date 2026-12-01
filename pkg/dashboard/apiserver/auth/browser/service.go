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

// Package browser manages Dashboard OAuth login transactions and encrypted browser sessions.
package browser

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/go-logr/logr"
	"golang.org/x/oauth2"
	"gorm.io/gorm"
)

const (
	loginLifetime   = 10 * time.Minute
	sessionLifetime = 24 * time.Hour
	ProviderTimeout = 10 * time.Second
)

// Token embeds the bearer credential forwarded to Kubernetes. OIDC binds it to a verified subject.
type Token struct {
	oauth2.Token
	Subject        string `json:"subject,omitempty"`
	PendingIDToken string `json:"pending_id_token,omitempty"`
}

type Provider interface {
	AuthorizationURL(ctx context.Context, state, verifier string) (string, error)
	Exchange(ctx context.Context, code, verifier string) (*Token, error)
	// Refresh can return an updated credential with a temporary error when the
	// provider rotated its refresh token before identity verification could finish.
	Refresh(ctx context.Context, previous *Token) (*Token, error)
}

type Service struct {
	method                     string
	provider                   Provider
	db                         *gorm.DB
	cipher                     cipher.AEAD
	logger                     logr.Logger
	logins, sessions           string
	apiPath, landing           string
	secure                     bool
	loginCookie, sessionCookie string
}

func New(method string, root *url.URL, secret, keyContext string, provider Provider, logger logr.Logger, db *gorm.DB) (*Service, error) {
	key, err := hkdf.Key(sha256.New, []byte(secret), nil, keyContext, 32)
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
	logins, sessions := method+"_logins", method+"_sessions"
	if err := db.Table(logins).AutoMigrate(&loginRecord{}); err != nil {
		return nil, err
	}
	if err := db.Table(sessions).AutoMigrate(&sessionRecord{}); err != nil {
		return nil, err
	}

	root.Path = strings.TrimSuffix(path.Clean("/"+root.Path), "/") + "/"
	root.RawPath = ""
	prefix := ""
	if root.Scheme == "https" {
		prefix = "__Secure-"
	}
	return &Service{
		method:        method,
		provider:      provider,
		db:            db,
		cipher:        aead,
		logger:        logger,
		logins:        logins,
		sessions:      sessions,
		apiPath:       root.JoinPath("api").EscapedPath(),
		landing:       root.EscapedPath(),
		secure:        root.Scheme == "https",
		loginCookie:   prefix + method + "_login",
		sessionCookie: prefix + method + "_session",
	}, nil
}

func (s *Service) Register(r *gin.RouterGroup) *gin.RouterGroup {
	endpoint := r.Group("/auth/"+s.method, func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Header("Referrer-Policy", "no-referrer")
		c.Next()
	})
	endpoint.GET("/redirect", s.handleRedirect)
	endpoint.GET("/callback", s.authCallback)
	endpoint.GET("/session", s.sessionStatus)
	endpoint.POST("/logout", s.logout)
	r.Use(s.middleware)
	return endpoint
}

func (s *Service) handleRedirect(c *gin.Context) {
	state, verifier := rand.Text(), oauth2.GenerateVerifier()
	ctx, cancel := context.WithTimeout(c.Request.Context(), ProviderTimeout)
	defer cancel()
	location, err := s.provider.AuthorizationURL(ctx, state, verifier)
	if err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	db := s.db.WithContext(c.Request.Context())
	s.cleanupExpired(db)
	login := loginRecord{ID: digest(state + "." + verifier), ExpiresAt: time.Now().Add(loginLifetime).Unix()}
	if err := db.Table(s.logins).Create(&login).Error; err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}

	s.setCookie(c, s.loginCookie, verifier, int(loginLifetime.Seconds()))
	c.Redirect(http.StatusFound, location)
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
	consumed := db.Table(s.logins).Where("id = ? AND expires_at > ?", digest(state+"."+verifier), time.Now().Unix()).Delete(&loginRecord{})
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

	providerCtx, cancel := context.WithTimeout(ctx, ProviderTimeout)
	defer cancel()
	token, err := s.provider.Exchange(providerCtx, code, verifier)
	if err != nil {
		if terminal(err) {
			authError(c, http.StatusUnauthorized)
		} else {
			authError(c, http.StatusServiceUnavailable)
		}
		return
	}

	sessionID := rand.Text()
	session := sessionRecord{ID: digest(sessionID), ExpiresAt: time.Now().Add(sessionLifetime).Unix()}
	session.Token, err = s.encryptToken(session.ID, token)
	if err != nil {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	previous, _ := c.Cookie(s.sessionCookie)
	err = db.Transaction(func(tx *gorm.DB) error {
		if previous != "" {
			if err := tx.Table(s.sessions).Delete(&sessionRecord{}, "id = ?", digest(previous)).Error; err != nil {
				return err
			}
		}
		return tx.Table(s.sessions).Create(&session).Error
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
		cookiePath += "/auth/" + s.method
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name: name, Value: value, Path: cookiePath, MaxAge: maxAge,
		HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteLaxMode,
	})
}

func (s *Service) logout(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != s.method {
		authError(c, http.StatusForbidden)
		return
	}
	if sessionID, err := c.Cookie(s.sessionCookie); err == nil && sessionID != "" {
		if err := s.db.WithContext(c.Request.Context()).Table(s.sessions).Delete(&sessionRecord{}, "id = ?", digest(sessionID)).Error; err != nil {
			authError(c, http.StatusServiceUnavailable)
			return
		}
	}
	s.setCookie(c, s.sessionCookie, "", -1)
	s.setCookie(c, s.loginCookie, "", -1)
	c.Status(http.StatusNoContent)
}
