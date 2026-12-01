// Copyright 2026 Chaos Mesh Authors.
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

package gcp

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/go-logr/logr"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/oauth2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
	"github.com/chaos-mesh/chaos-mesh/pkg/dashboard/apiserver/auth/oidc"
)

const (
	rootURL      = "https://dashboard.test/mesh"
	authPath     = "/api/auth/gcp"
	initialToken = `{"access_token":"fixture-google-access","refresh_token":"fixture-google-refresh","expires_in":120,"token_type":"Bearer"}`
	renewedToken = `{"access_token":"fixture-google-renewed","refresh_token":"fixture-google-rotated","expires_in":120,"token_type":"Bearer"}`
)

var gcpHeaders = http.Header{"X-Authorization-Method": {"gcp"}}

type tokenTransport func(*http.Request) (*http.Response, error)

func (f tokenTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func tokenResponse(status int, body string) (*http.Response, error) {
	return &http.Response{StatusCode: status, Header: http.Header{"Content-Type": {"application/json"}}, Body: io.NopCloser(strings.NewReader(body))}, nil
}

type testBrowser struct {
	router           http.Handler
	jar              http.CookieJar
	ctx              context.Context
	tokenEndpoint    tokenTransport
	userInfoEndpoint tokenTransport
	challenge        string
	wantBearer       string
}

func newBrowser(t *testing.T, conf *config.ChaosDashboardConfig) *testBrowser {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)
	t.Cleanup(func() { require.NoError(t, sqlDB.Close()) })
	conf.RootURL = rootURL
	conf.GcpClientID = "client"
	conf.GcpClientSecret = "secret"
	conf.OidcClientID, conf.OidcClientSecret = "oidc-client", "oidc-secret"
	conf.OidcIssuerURL = "https://issuer.test"
	service, err := NewService(conf, logr.Discard(), db)
	require.NoError(t, err)
	oidcService, err := oidc.NewService(conf, logr.Discard(), db)
	require.NoError(t, err)
	router := gin.New()
	api := router.Group("/api")
	Register(api, service, conf)
	oidc.Register(api, oidcService, conf)
	jar, err := cookiejar.New(nil)
	require.NoError(t, err)
	b := &testBrowser{router: http.StripPrefix("/mesh", router), jar: jar, ctx: t.Context()}
	api.GET("/resource", func(c *gin.Context) {
		assert.Equal(t, b.wantBearer, c.GetHeader("Authorization"))
		c.Status(http.StatusNoContent)
	})
	return b
}

func (b *testBrowser) request(t *testing.T, method, path string, headers http.Header) *httptest.ResponseRecorder {
	t.Helper()
	transport := tokenTransport(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() == googleUserInfoURL && b.userInfoEndpoint != nil {
			return b.userInfoEndpoint(r)
		}
		if r.URL.String() != "https://oauth2.googleapis.com/token" || b.tokenEndpoint == nil {
			t.Errorf("unexpected provider request to %s", r.URL)
			return nil, fmt.Errorf("unexpected provider request")
		}
		if err := r.ParseForm(); err != nil {
			return nil, err
		}
		if r.Form.Get("grant_type") == "authorization_code" {
			assert.Equal(t, "code", r.Form.Get("code"))
			assert.Equal(t, rootURL+authPath+"/callback", r.Form.Get("redirect_uri"))
			verifier := r.Form.Get("code_verifier")
			assert.NotEmpty(t, verifier)
			assert.Equal(t, b.challenge, oauth2.S256ChallengeFromVerifier(verifier))
		}
		return b.tokenEndpoint(r)
	})
	ctx := context.WithValue(b.ctx, oauth2.HTTPClient, &http.Client{Transport: transport})
	req := httptest.NewRequestWithContext(ctx, method, rootURL+path, nil)
	for name, values := range headers {
		for _, value := range values {
			req.Header.Add(name, value)
		}
	}
	for _, cookie := range b.jar.Cookies(req.URL) {
		req.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	b.router.ServeHTTP(w, req)
	cookies := w.Result().Cookies()
	b.jar.SetCookies(req.URL, cookies)
	for _, c := range cookies {
		if c.Value != "" && c.MaxAge >= 0 {
			assert.True(t, c.HttpOnly, c.Name)
			assert.True(t, c.Secure, c.Name)
			assert.Contains(t, []http.SameSite{http.SameSiteLaxMode, http.SameSiteStrictMode}, c.SameSite, c.Name)
		}
	}
	assert.NotContains(t, fmt.Sprint(w.Header()), "fixture-google-")
	assert.NotContains(t, w.Body.String(), "fixture-google-")
	return w
}

func (b *testBrowser) beginLogin(t *testing.T) string {
	t.Helper()
	w := b.request(t, http.MethodGet, authPath+"/redirect", nil)
	require.Equal(t, http.StatusFound, w.Code)
	u, err := url.Parse(w.Header().Get("Location"))
	require.NoError(t, err)
	require.Equal(t, "accounts.google.com", u.Host)
	q := u.Query()
	assert.Equal(t, "client", q.Get("client_id"))
	assert.Equal(t, []string{"https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/container.read-only"}, q["scope"])
	assert.Equal(t, "offline", q.Get("access_type"))
	assert.Equal(t, rootURL+authPath+"/callback", q.Get("redirect_uri"))
	assert.Equal(t, "S256", q.Get("code_challenge_method"))
	b.challenge = q.Get("code_challenge")
	require.NotEmpty(t, b.challenge)
	require.NotEmpty(t, q.Get("state"))
	return authPath + "/callback?" + url.Values{"state": {q.Get("state")}, "code": {"code"}}.Encode()
}

func (b *testBrowser) login(t *testing.T, token string) {
	t.Helper()
	b.tokenEndpoint = func(r *http.Request) (*http.Response, error) {
		assert.Equal(t, "authorization_code", r.Form.Get("grant_type"))
		return tokenResponse(http.StatusOK, token)
	}
	callback := b.beginLogin(t)
	w := b.request(t, http.MethodGet, callback, nil)
	require.Equal(t, http.StatusFound, w.Code, w.Body.String())
	require.Equal(t, "/mesh/", w.Header().Get("Location"))
	b.tokenEndpoint = nil
}

func (b *testBrowser) checkSession(t *testing.T, authenticated bool) {
	t.Helper()
	w := b.request(t, http.MethodGet, authPath+"/session", gcpHeaders)
	require.Equal(t, http.StatusOK, w.Code, w.Body.String())
	assert.Contains(t, w.Header().Get("Cache-Control"), "no-store")
	assert.JSONEq(t, fmt.Sprintf(`{"authenticated":%t}`, authenticated), w.Body.String())
}

func TestGCPAccount(t *testing.T) {
	b := newBrowser(t, &config.ChaosDashboardConfig{SecurityMode: true, GcpSecurityMode: true})
	endpoint := authPath + "/account"

	require.Equal(t, http.StatusUnauthorized, b.request(t, http.MethodGet, endpoint, gcpHeaders).Code)
	b.login(t, initialToken)
	require.Equal(t, http.StatusForbidden, b.request(t, http.MethodGet, endpoint, nil).Code)
	b.userInfoEndpoint = func(request *http.Request) (*http.Response, error) {
		assert.Equal(t, http.MethodGet, request.Method)
		assert.Equal(t, "Bearer fixture-google-access", request.Header.Get("Authorization"))
		return tokenResponse(http.StatusOK, `{"email":"operator@example.test","id":"provider-id","name":"Operator"}`)
	}
	response := b.request(t, http.MethodGet, endpoint, gcpHeaders)
	require.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "no-store", response.Header().Get("Cache-Control"))
	assert.JSONEq(t, `{"email":"operator@example.test"}`, response.Body.String())

	b.userInfoEndpoint = func(*http.Request) (*http.Response, error) {
		return tokenResponse(http.StatusForbidden, `{"error":"private provider response"}`)
	}
	response = b.request(t, http.MethodGet, endpoint, gcpHeaders)
	require.Equal(t, http.StatusBadGateway, response.Code)
	assert.NotContains(t, response.Body.String(), "private provider response")
	b.checkSession(t, true)
	require.Equal(t, http.StatusNoContent, b.request(t, http.MethodPost, authPath+"/logout", gcpHeaders).Code)
	require.Equal(t, http.StatusUnauthorized, b.request(t, http.MethodGet, endpoint, gcpHeaders).Code)
}

func TestGCPSessionLifecycle(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := newBrowser(t, &config.ChaosDashboardConfig{SecurityMode: true, GcpSecurityMode: true, OidcSecurityMode: true})
		b.checkSession(t, false)
		b.login(t, initialToken)
		b.checkSession(t, true)
		b.wantBearer = "Bearer fixture-google-access"
		require.Equal(t, 204, b.request(t, "GET", "/api/resource", gcpHeaders).Code)
		b.wantBearer = "Bearer manual"
		require.Equal(t, 204, b.request(t, "GET", "/api/resource", http.Header{"Authorization": {"Bearer manual"}}).Code)

		time.Sleep(3 * time.Minute)
		var calls atomic.Int32
		b.tokenEndpoint = func(r *http.Request) (*http.Response, error) {
			assert.Equal(t, "refresh_token", r.Form.Get("grant_type"))
			assert.Equal(t, "fixture-google-refresh", r.Form.Get("refresh_token"))
			calls.Add(1)
			return tokenResponse(http.StatusOK, renewedToken)
		}
		b.wantBearer = "Bearer fixture-google-renewed"
		var wg sync.WaitGroup
		for range 4 {
			wg.Go(func() { assert.Equal(t, 204, b.request(t, "GET", "/api/resource", gcpHeaders).Code) })
		}
		wg.Wait()
		require.EqualValues(t, 1, calls.Load())
		time.Sleep(3 * time.Minute)
		ctx, cancel := context.WithCancel(t.Context())
		defer cancel()
		b.ctx = ctx
		b.tokenEndpoint = func(r *http.Request) (*http.Response, error) {
			assert.Equal(t, "fixture-google-rotated", r.Form.Get("refresh_token"))
			cancel()
			return tokenResponse(http.StatusOK, renewedToken)
		}
		b.request(t, "GET", authPath+"/session", gcpHeaders)
		b.ctx = t.Context()
		b.tokenEndpoint = nil
		b.checkSession(t, true)
		require.Equal(t, 403, b.request(t, "GET", authPath+"/session", nil).Code)
		require.Equal(t, 403, b.request(t, "POST", authPath+"/logout", nil).Code)
		b.checkSession(t, true)
		sessionURL, err := url.Parse(rootURL + "/api/resource")
		require.NoError(t, err)
		priorCookies := b.jar.Cookies(sessionURL)
		require.NotEmpty(t, priorCookies)
		for range 2 {
			require.Equal(t, 204, b.request(t, "POST", authPath+"/logout", gcpHeaders).Code)
		}
		b.checkSession(t, false)
		require.Empty(t, b.jar.Cookies(sessionURL))
		b.jar.SetCookies(sessionURL, priorCookies)
		response := b.request(t, "GET", "/api/resource", gcpHeaders)
		require.Equal(t, http.StatusUnauthorized, response.Code)
		assert.JSONEq(t, `{"type":"error.api.gcp_session_expired","message":"Unauthorized"}`, response.Body.String())
	})
}

func TestGCPCallbackRequiresLoginState(t *testing.T) {
	for _, which := range []string{"missing state", "different login", "fresh browser"} {
		t.Run(which, func(t *testing.T) {
			b := newBrowser(t, &config.ChaosDashboardConfig{SecurityMode: true, GcpSecurityMode: true})
			callback := b.beginLogin(t)
			switch which {
			case "missing state":
				callback = authPath + "/callback?code=code"
			case "different login":
				require.NotEqual(t, callback, b.beginLogin(t))
			case "fresh browser":
				var err error
				b.jar, err = cookiejar.New(nil)
				require.NoError(t, err)
			}
			require.Equal(t, 400, b.request(t, "GET", callback, nil).Code)
			b.checkSession(t, false)
		})
	}
}

func TestGCPConfiguration(t *testing.T) {
	_, err := NewService(&config.ChaosDashboardConfig{RootURL: "://invalid"}, logr.Discard(), nil)
	require.Error(t, err)
	for _, conf := range []config.ChaosDashboardConfig{{}, {SecurityMode: true}, {GcpSecurityMode: true}} {
		b := newBrowser(t, &conf)
		for _, endpoint := range []string{"redirect", "callback", "session", "logout"} {
			method := http.MethodGet
			if endpoint == "logout" {
				method = http.MethodPost
			}
			require.Equal(t, 404, b.request(t, method, authPath+"/"+endpoint, nil).Code)
		}
	}
}

// A Dashboard upgrade must keep sessions stored by the original GCP service usable.
func TestExistingGCPSessionAfterUpgrade(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	sqlDB.SetMaxOpenConns(1)
	t.Cleanup(func() { require.NoError(t, sqlDB.Close()) })
	for _, ddl := range []string{
		"CREATE TABLE gcp_logins (id text PRIMARY KEY, expires_at integer)",
		"CREATE INDEX idx_gcp_logins_expires_at ON gcp_logins(expires_at)",
		"CREATE TABLE gcp_sessions (id text PRIMARY KEY, expires_at integer, token blob)",
		"CREATE INDEX idx_gcp_sessions_expires_at ON gcp_sessions(expires_at)",
	} {
		require.NoError(t, db.Exec(ddl).Error)
	}
	key, err := hkdf.Key(sha256.New, []byte("secret"), nil, "chaos-dashboard/gcp-session/v1", 32)
	require.NoError(t, err)
	block, err := aes.NewCipher(key)
	require.NoError(t, err)
	legacyCipher, err := cipher.NewGCMWithRandomNonce(block)
	require.NoError(t, err)
	id := fmt.Sprintf("%x", sha256.Sum256([]byte("existing-cookie")))
	expiry := time.Now().Add(time.Hour)
	plain, err := json.Marshal(oauth2.Token{AccessToken: "existing-google-token", RefreshToken: "existing-refresh", Expiry: expiry})
	require.NoError(t, err)
	encrypted := legacyCipher.Seal(nil, nil, plain, []byte(id))
	require.NoError(t, db.Exec("INSERT INTO gcp_sessions VALUES (?, ?, ?)", id, expiry.Unix(), encrypted).Error)
	conf := &config.ChaosDashboardConfig{RootURL: rootURL, SecurityMode: true, GcpSecurityMode: true, GcpClientID: "client", GcpClientSecret: "secret"}
	s, err := NewService(conf, logr.Discard(), db)
	require.NoError(t, err)
	r := gin.New()
	api := r.Group("/api")
	Register(api, s, conf)
	api.GET("/resource", func(c *gin.Context) { c.String(200, c.GetHeader("Authorization")) })
	req := httptest.NewRequest("GET", "/api/resource", nil)
	req.Header.Set("X-Authorization-Method", "gcp")
	req.AddCookie(&http.Cookie{Name: "__Secure-gcp_session", Value: "existing-cookie"})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	require.Equal(t, 200, w.Code)
	require.Equal(t, "Bearer existing-google-token", w.Body.String())
	for _, index := range []string{"idx_gcp_logins_expires_at", "idx_gcp_sessions_expires_at"} {
		var count int
		require.NoError(t, db.Raw("SELECT count(*) FROM sqlite_master WHERE type='index' AND name=?", index).Scan(&count).Error)
		require.Equal(t, 1, count)
	}
}
