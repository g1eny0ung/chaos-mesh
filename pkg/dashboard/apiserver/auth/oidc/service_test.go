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

package oidc

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"math/big"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/go-logr/logr"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/oauth2"
	"gorm.io/gorm"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
)

const dashboard = "https://dashboard.test/mesh"
const base = "/api/auth/oidc"

type testIssuer struct {
	server           *httptest.Server
	keys             map[string]*rsa.PrivateKey
	keyID            string
	keysStatus       int
	discoveryStatus  int
	discoveries      atomic.Int32
	challengeMethods []string
	token            func(http.ResponseWriter, *http.Request)
}

func (i *testIssuer) serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	switch r.URL.Path {
	case "/.well-known/openid-configuration":
		i.discoveries.Add(1)
		if i.discoveryStatus != 0 {
			w.WriteHeader(i.discoveryStatus)
			return
		}
		u := i.server.URL
		json.NewEncoder(w).Encode(map[string]any{"issuer": u, "authorization_endpoint": u + "/authorize", "token_endpoint": u + "/token", "jwks_uri": u + "/keys", "code_challenge_methods_supported": i.challengeMethods, "scopes_supported": []string{"openid", "offline_access"}})
	case "/keys":
		if i.keysStatus != 0 {
			w.WriteHeader(i.keysStatus)
			return
		}
		key := i.keys[i.keyID].PublicKey
		json.NewEncoder(w).Encode(map[string]any{"keys": []any{map[string]string{"kty": "RSA", "kid": i.keyID, "alg": "RS256", "n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes())}}})
	case "/token":
		if err := r.ParseForm(); err != nil {
			http.Error(w, "malformed token request", 400)
			return
		}
		i.token(w, r)
	default:
		http.NotFound(w, r)
	}
}

func (i *testIssuer) sign(t *testing.T, claims map[string]any) string {
	t.Helper()
	raw := map[string]any{"iss": i.server.URL, "sub": "operator", "aud": "client", "exp": time.Now().Add(time.Hour).Unix()}
	for k, v := range claims {
		raw[k] = v
	}
	encode := func(value any) string {
		b, err := json.Marshal(value)
		require.NoError(t, err)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	body := encode(map[string]string{"alg": "RS256", "kid": i.keyID}) + "." + encode(raw)
	hash := sha256.Sum256([]byte(body))
	sig, err := rsa.SignPKCS1v15(rand.Reader, i.keys[i.keyID], crypto.SHA256, hash[:])
	require.NoError(t, err)
	return body + "." + base64.RawURLEncoding.EncodeToString(sig)
}

type browserFixture struct {
	conf   config.ChaosDashboardConfig
	dbPath string
	jar    http.CookieJar
	api    http.Handler
	issuer *testIssuer
}

func newFixture(t *testing.T) *browserFixture {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	require.NoError(t, err)
	i := &testIssuer{keys: map[string]*rsa.PrivateKey{"first": key}, keyID: "first", challengeMethods: []string{"S256"}}
	i.server = httptest.NewTLSServer(http.HandlerFunc(i.serve))
	t.Cleanup(i.server.Close)
	dir := t.TempDir()
	ca := filepath.Join(dir, "issuer.pem")
	require.NoError(t, os.WriteFile(ca, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: i.server.Certificate().Raw}), 0600))
	jar, err := cookiejar.New(nil)
	require.NoError(t, err)
	b := &browserFixture{jar: jar, issuer: i, dbPath: filepath.Join(dir, "dashboard.db"), conf: config.ChaosDashboardConfig{SecurityMode: true, OidcSecurityMode: true, RootURL: dashboard, OidcIssuerURL: i.server.URL, OidcClientID: "client", OidcClientSecret: "secret", OidcCaFile: ca}}
	b.api = b.replica(t)
	return b
}

func (b *browserFixture) replica(t *testing.T) http.Handler {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(b.dbPath+"?_pragma=busy_timeout(5000)"), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, sqlDB.Close()) })
	s, err := NewService(&b.conf, logr.Discard(), db)
	require.NoError(t, err)
	r := gin.New()
	api := r.Group("/api")
	Register(api, s, &b.conf)
	api.GET("/resource", func(c *gin.Context) { c.String(http.StatusOK, c.GetHeader("Authorization")) })
	return http.StripPrefix("/mesh", r)
}

func (b *browserFixture) request(handler http.Handler, method, path, authMethod string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, dashboard+path, nil)
	req.Header.Set("X-Authorization-Method", authMethod)
	if authMethod == "" {
		req.Header.Set("Authorization", "Bearer manual-kubernetes-token")
	}
	for _, cookie := range b.jar.Cookies(req.URL) {
		req.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	b.jar.SetCookies(req.URL, w.Result().Cookies())
	return w
}

func (b *browserFixture) begin(t *testing.T) (string, string) {
	t.Helper()
	w := b.request(b.api, "GET", base+"/redirect", "")
	require.Equal(t, 302, w.Code, w.Body.String())
	u, err := url.Parse(w.Header().Get("Location"))
	require.NoError(t, err)
	q := u.Query()
	assert.Equal(t, dashboard+base+"/callback", q.Get("redirect_uri"))
	assert.Equal(t, "openid", q.Get("scope"))
	assert.Empty(t, q.Get("access_type"))
	assert.Equal(t, "S256", q.Get("code_challenge_method"))
	require.NotEmpty(t, q.Get("code_challenge"))
	require.NotEmpty(t, q.Get("state"))
	cookies := w.Result().Cookies()
	require.Len(t, cookies, 1)
	assert.True(t, cookies[0].HttpOnly)
	assert.True(t, cookies[0].Secure)
	assert.Equal(t, http.SameSiteLaxMode, cookies[0].SameSite)
	assert.Equal(t, "/mesh/api/auth/oidc", cookies[0].Path)
	return base + "/callback?" + url.Values{"state": {q.Get("state")}, "code": {"test"}}.Encode(), q.Get("code_challenge")
}

func tokenResponse(w http.ResponseWriter, id, refresh string) {
	data := map[string]any{"access_token": "provider-access", "token_type": "Bearer", "expires_in": 3600}
	if id != "" {
		data["id_token"] = id
	}
	if refresh != "" {
		data["refresh_token"] = refresh
	}
	json.NewEncoder(w).Encode(data)
}

func (b *browserFixture) login(t *testing.T, id, refresh string, handler http.Handler) {
	t.Helper()
	callback, challenge := b.begin(t)
	b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "authorization_code", r.Form.Get("grant_type"))
		assert.Equal(t, "test", r.Form.Get("code"))
		assert.Equal(t, dashboard+base+"/callback", r.Form.Get("redirect_uri"))
		assert.Equal(t, challenge, oauth2.S256ChallengeFromVerifier(r.Form.Get("code_verifier")))
		tokenResponse(w, id, refresh)
	}
	w := b.request(handler, "GET", callback, "")
	require.Equal(t, 302, w.Code, w.Body.String())
	assert.Equal(t, "/mesh/", w.Header().Get("Location"))
	assert.NotContains(t, w.Header().Get("Set-Cookie"), id)
	sessionCookies := w.Result().Cookies()
	require.Len(t, sessionCookies, 2)
	for _, cookie := range sessionCookies {
		if cookie.MaxAge < 0 {
			continue
		}
		assert.Equal(t, "__Secure-oidc_session", cookie.Name)
		assert.True(t, cookie.HttpOnly)
		assert.True(t, cookie.Secure)
		assert.Equal(t, http.SameSiteLaxMode, cookie.SameSite)
		assert.Equal(t, "/mesh/api", cookie.Path)
		assert.NotContains(t, cookie.Value, ".")
	}
	require.Equal(t, 400, b.request(handler, "GET", callback, "").Code)
}

func TestOIDCBrowserSession(t *testing.T) {
	b := newFixture(t)
	replica := b.replica(t)
	req := func(method, path, auth string) *httptest.ResponseRecorder {
		return b.request(b.api, method, path, auth)
	}
	require.JSONEq(t, `{"authenticated":false}`, req("GET", base+"/session", "oidc").Body.String())
	require.Equal(t, 403, req("GET", base+"/session", "").Code)
	callback, _ := b.begin(t)
	original := b.jar
	b.jar, _ = cookiejar.New(nil)
	require.Equal(t, 400, req("GET", callback, "").Code)
	b.jar = original
	token := b.issuer.sign(t, nil)
	b.login(t, token, "provider-refresh", replica)
	require.JSONEq(t, `{"authenticated":true}`, req("GET", base+"/session", "oidc").Body.String())
	require.Equal(t, "Bearer "+token, req("GET", "/api/resource", "oidc").Body.String())
	require.Equal(t, "Bearer manual-kubernetes-token", req("GET", "/api/resource", "").Body.String())
	assert.EqualValues(t, 2, b.issuer.discoveries.Load())
	require.Equal(t, 403, req("POST", base+"/logout", "").Code)
	u, err := url.Parse(dashboard + "/api/resource")
	require.NoError(t, err)
	previous := b.jar.Cookies(u)
	require.Equal(t, 204, req("POST", base+"/logout", "oidc").Code)
	b.jar.SetCookies(u, previous)
	w := b.request(replica, "GET", "/api/resource", "oidc")
	require.Equal(t, 401, w.Code)
	require.JSONEq(t, `{"type":"error.api.oidc_session_expired","message":"Unauthorized"}`, w.Body.String())
}
