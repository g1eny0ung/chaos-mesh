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
	"crypto/rand"
	"crypto/rsa"
	"io"
	"net/http"
	"net/url"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/go-logr/logr"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
)

func TestOIDCRefreshAcrossReplicas(t *testing.T) {
	b := newFixture(t)
	replica := b.replica(t)
	expiry := time.Now().Add(3 * time.Second).Truncate(time.Second)
	initial := b.issuer.sign(t, map[string]any{"exp": expiry.Unix()})
	b.login(t, initial, "refresh-first", b.api)
	require.Equal(t, "Bearer "+initial, b.request(replica, "GET", "/api/resource", "oidc").Body.String())
	time.Sleep(time.Until(expiry))

	b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "refresh_token", r.Form.Get("grant_type"))
		assert.Equal(t, "refresh-first", r.Form.Get("refresh_token"))
		http.Error(w, `{"error":"temporarily_unavailable"}`, 503)
	}
	w := b.request(b.api, "GET", "/api/resource", "oidc")
	require.Equal(t, 503, w.Code)
	assert.Empty(t, w.Result().Cookies())

	newKey, err := rsa.GenerateKey(rand.Reader, 2048)
	require.NoError(t, err)
	b.issuer.key = newKey
	b.issuer.keyID = "second"
	expiry = time.Now().Add(4 * time.Second).Truncate(time.Second)
	renewed := b.issuer.sign(t, map[string]any{"exp": expiry.Unix()})
	var refreshes atomic.Int32
	b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
		refreshes.Add(1)
		assert.Equal(t, "refresh-first", r.Form.Get("refresh_token"))
		tokenResponse(w, renewed, "refresh-second")
	}
	b.issuer.keysStatus = 503
	require.Equal(t, 503, b.request(b.api, "GET", "/api/resource", "oidc").Code)
	b.issuer.keysStatus = 0
	var wg sync.WaitGroup
	for _, r := range []http.Handler{replica, b.api, replica, b.api} {
		wg.Go(func() {
			w := b.request(r, "GET", "/api/resource", "oidc")
			assert.Equal(t, 200, w.Code)
			assert.Equal(t, "Bearer "+renewed, w.Body.String())
		})
	}
	wg.Wait()
	require.EqualValues(t, 1, refreshes.Load())
	time.Sleep(time.Until(expiry))
	b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "refresh-second", r.Form.Get("refresh_token"))
		w.WriteHeader(400)
		io.WriteString(w, `{"error":"invalid_grant"}`)
	}
	w = b.request(replica, "GET", "/api/resource", "oidc")
	require.Equal(t, 401, w.Code)
	require.JSONEq(t, `{"type":"error.api.oidc_session_expired","message":"Unauthorized"}`, w.Body.String())
	require.JSONEq(t, `{"authenticated":false}`, b.request(b.api, "GET", base+"/session", "oidc").Body.String())
}

func TestOIDCIdentityValidation(t *testing.T) {
	b := newFixture(t)
	for name, claims := range map[string]map[string]any{
		"expired":          {"exp": time.Now().Add(-time.Minute).Unix()},
		"issuer":           {"iss": "https://different.test"},
		"audience":         {"aud": "another-client"},
		"authorized party": {"aud": []string{"client", "other"}, "azp": "other"},
		"subject":          {"sub": ""},
	} {
		t.Run(name, func(t *testing.T) {
			callback, _ := b.begin(t)
			id := b.issuer.sign(t, claims)
			b.issuer.token = func(w http.ResponseWriter, _ *http.Request) { tokenResponse(w, id, "refresh") }
			require.Equal(t, 401, b.request(b.api, "GET", callback, "").Code)
			require.JSONEq(t, `{"authenticated":false}`, b.request(b.api, "GET", base+"/session", "oidc").Body.String())
		})
	}
}

func TestOIDCRefreshRequiresVerifiedIdentity(t *testing.T) {
	for _, tt := range []struct {
		name       string
		refresh    string
		claims     map[string]any
		wantStatus int
	}{
		{name: "no refresh", wantStatus: 401},
		{name: "missing identity", refresh: "original", wantStatus: 401},
		{name: "changed subject", refresh: "original", claims: map[string]any{"sub": "new-identity"}, wantStatus: 401},
		{name: "rotated identity without rotating refresh token", refresh: "original", claims: map[string]any{}, wantStatus: 200},
	} {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			b := newFixture(t)
			expiry := time.Now().Add(3 * time.Second).Truncate(time.Second)
			initial := b.issuer.sign(t, map[string]any{"exp": expiry.Unix()})
			b.login(t, initial, tt.refresh, b.api)
			time.Sleep(time.Until(expiry))
			var id string
			if tt.claims != nil {
				id = b.issuer.sign(t, tt.claims)
			}
			b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
				assert.NotEmpty(t, tt.refresh)
				assert.Equal(t, tt.refresh, r.Form.Get("refresh_token"))
				tokenResponse(w, id, "")
			}
			w := b.request(b.api, "GET", "/api/resource", "oidc")
			require.Equal(t, tt.wantStatus, w.Code)
			if tt.wantStatus == 200 {
				require.Equal(t, "Bearer "+id, w.Body.String())
				return
			}
			require.JSONEq(t, `{"authenticated":false}`, b.request(b.api, "GET", base+"/session", "oidc").Body.String())
		})
	}
}

func TestOIDCDiscoveryRecoveryAndConfiguration(t *testing.T) {
	b := newFixture(t)
	b.issuer.discoveryStatus = 503
	w := b.request(b.api, "GET", base+"/redirect", "")
	require.Equal(t, 503, w.Code)
	require.Empty(t, w.Result().Cookies())
	b.issuer.discoveryStatus = 0
	b.begin(t)
	b.conf.OidcCaFile = ""
	require.Equal(t, 503, b.request(b.replica(t), "GET", base+"/redirect", "").Code)
	for _, mode := range []config.ChaosDashboardConfig{{OidcSecurityMode: true}, {SecurityMode: true}} {
		b.conf = mode
		require.Equal(t, 404, b.request(b.replica(t), "GET", base+"/redirect", "").Code)
	}
	_, err := NewService(&config.ChaosDashboardConfig{SecurityMode: true, OidcSecurityMode: true, RootURL: "://invalid"}, logr.Discard(), nil)
	require.Error(t, err)

	for _, tt := range []struct {
		name   string
		scopes string
		params string
		error  string
	}{
		{name: "openid is required", scopes: "email", error: "OIDC_SCOPES must include openid"},
		{name: "malformed JSON", params: "{", error: "invalid OIDC_AUTHORIZATION_PARAMS"},
		{name: "reserved protocol parameter", params: `{"state":"unexpected"}`, error: "unsupported OIDC authorization parameter"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			conf := config.ChaosDashboardConfig{
				SecurityMode: true, OidcSecurityMode: true, RootURL: dashboard,
				OidcIssuerURL: "https://issuer.test", OidcClientID: "client", OidcClientSecret: "secret",
				OidcScopes: tt.scopes, OidcAuthorizationParams: tt.params,
			}
			_, err := NewService(&conf, logr.Discard(), nil)
			require.ErrorContains(t, err, tt.error)
		})
	}
}

func TestOIDCAuthorizationOptions(t *testing.T) {
	for _, tt := range []struct {
		name       string
		methods    []string
		scopes     string
		params     string
		wantScope  string
		wantParams map[string]string
		wantPKCE   bool
	}{
		{name: "defaults", methods: []string{"S256"}, wantScope: "openid", wantPKCE: true},
		{
			name: "explicit authorization parameters", methods: []string{"S256"},
			scopes: "openid email", params: `{"access_type":"offline","prompt":"consent"}`, wantScope: "openid email",
			wantParams: map[string]string{"access_type": "offline", "prompt": "consent"}, wantPKCE: true,
		},
		{
			name: "explicit offline scope without S256", methods: []string{"plain"},
			scopes: "openid offline_access", wantScope: "openid offline_access",
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			b := newFixture(t)
			b.issuer.challengeMethods = tt.methods
			b.conf.OidcScopes = tt.scopes
			b.conf.OidcAuthorizationParams = tt.params
			w := b.request(b.replica(t), "GET", base+"/redirect", "")
			require.Equal(t, http.StatusFound, w.Code)
			u, err := url.Parse(w.Header().Get("Location"))
			require.NoError(t, err)
			q := u.Query()
			assert.Equal(t, tt.wantScope, q.Get("scope"))
			for _, name := range []string{"access_type", "prompt"} {
				value, configured := tt.wantParams[name]
				assert.Equal(t, configured, q.Has(name))
				assert.Equal(t, value, q.Get(name))
			}
			require.NotEmpty(t, q.Get("state"))
			if tt.wantPKCE {
				assert.Equal(t, "S256", q.Get("code_challenge_method"))
				assert.NotEmpty(t, q.Get("code_challenge"))
			} else {
				assert.False(t, q.Has("code_challenge_method"))
				assert.False(t, q.Has("code_challenge"))
			}
		})
	}
}

func TestConcurrentOIDCRefresh(t *testing.T) {
	b := newFixture(t)
	replica := b.replica(t)
	expiry := time.Now().Add(2 * time.Second).Truncate(time.Second)
	initial := b.issuer.sign(t, map[string]any{"exp": expiry.Unix()})
	b.login(t, initial, "first", b.api)
	renewed := b.issuer.sign(t, nil)
	var exchanges atomic.Int32
	b.issuer.token = func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "first", r.Form.Get("refresh_token"))
		exchanges.Add(1)
		tokenResponse(w, renewed, "second")
	}
	time.Sleep(time.Until(expiry))
	start := make(chan struct{})
	var group sync.WaitGroup
	for _, handler := range []http.Handler{b.api, replica, b.api, replica} {
		group.Go(func() {
			<-start
			w := b.request(handler, "GET", "/api/resource", "oidc")
			assert.Equal(t, 200, w.Code)
			assert.Equal(t, "Bearer "+renewed, w.Body.String())
		})
	}
	close(start)
	group.Wait()
	require.EqualValues(t, 1, exchanges.Load())
}

func TestOIDCSigningKeyMismatch(t *testing.T) {
	b := newFixture(t)
	callback, _ := b.begin(t)
	signed := b.issuer.sign(t, nil)
	// The issuer has retired this signing key before publishing the response.
	next, err := rsa.GenerateKey(rand.Reader, 2048)
	require.NoError(t, err)
	b.issuer.key = next
	b.issuer.keyID = "next"
	b.issuer.token = func(w http.ResponseWriter, _ *http.Request) { tokenResponse(w, signed, "refresh") }
	w := b.request(b.api, "GET", callback, "")
	require.Equal(t, 401, w.Code)
	require.JSONEq(t, `{"authenticated":false}`, b.request(b.api, "GET", base+"/session", "oidc").Body.String())
}
