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
	"errors"
	"net/http"
	"testing"
	"testing/synctest"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
)

func TestGCPProviderFailureRecovery(t *testing.T) {
	for _, endpoint := range []string{"callback", "refresh"} {
		for _, tc := range []struct {
			name   string
			body   string
			status int
		}{
			{name: "transport"},
			{name: "invalid grant", body: `{"error":"invalid_grant"}`, status: 400},
			{name: "unavailable", body: `{"error":"temporarily_unavailable"}`, status: 503},
			{name: "malformed token", body: `{`, status: 200},
			{name: "missing access token", body: `{"expires_in":3600}`, status: 200},
			{name: "numeric access token", body: `{"access_token":42}`, status: 200},
			{name: "canceled"},
			{name: "deadline"},
		} {
			t.Run(endpoint+"/"+tc.name, func(t *testing.T) {
				synctest.Test(t, func(t *testing.T) {
					b := newBrowser(t, &config.ChaosDashboardConfig{SecurityMode: true, GcpSecurityMode: true})
					path := "/api/resource"
					headers := gcpHeaders
					if endpoint == "callback" {
						path = b.beginLogin(t)
						headers = nil
					} else {
						b.login(t, initialToken)
						time.Sleep(3 * time.Minute)
					}
					ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
					defer cancel()
					b.ctx = ctx
					calls := 0
					b.tokenEndpoint = func(r *http.Request) (*http.Response, error) {
						calls++
						switch tc.name {
						case "transport":
							return nil, errors.New("connection reset")
						case "canceled":
							cancel()
							if endpoint == "callback" {
								assert.ErrorIs(t, r.Context().Err(), context.Canceled)
							}
							return nil, context.Canceled
						case "deadline":
							<-r.Context().Done()
							assert.ErrorIs(t, r.Context().Err(), context.DeadlineExceeded)
							return nil, r.Context().Err()
						default:
							return tokenResponse(tc.status, tc.body)
						}
					}
					failed := b.request(t, "GET", path, headers)
					wantStatus := http.StatusServiceUnavailable
					if tc.name == "invalid grant" {
						wantStatus = http.StatusUnauthorized
					}
					require.Equal(t, wantStatus, failed.Code, failed.Body.String())
					require.Positive(t, calls)
					require.Empty(t, failed.Header().Get("Location"))
					b.ctx = t.Context()
					b.tokenEndpoint = nil

					if endpoint == "callback" || tc.name == "invalid grant" {
						b.checkSession(t, false)
						b.login(t, renewedToken)
					} else {
						b.tokenEndpoint = func(r *http.Request) (*http.Response, error) {
							assert.Equal(t, "fixture-google-refresh", r.Form.Get("refresh_token"))
							return tokenResponse(http.StatusOK, renewedToken)
						}
					}
					b.wantBearer = "Bearer fixture-google-renewed"
					require.Equal(t, 204, b.request(t, "GET", "/api/resource", gcpHeaders).Code)
				})
			})
		}
	}
}

func TestGCPExpiredTokenWithoutRefreshRequiresLogin(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := newBrowser(t, &config.ChaosDashboardConfig{SecurityMode: true, GcpSecurityMode: true})
		b.login(t, `{"access_token":"fixture-google-access","expires_in":120,"token_type":"Bearer"}`)
		b.checkSession(t, true)
		time.Sleep(3 * time.Minute)
		require.Equal(t, 401, b.request(t, "GET", "/api/resource", gcpHeaders).Code)
		b.checkSession(t, false)
		b.login(t, renewedToken)
		b.checkSession(t, true)
	})
}
