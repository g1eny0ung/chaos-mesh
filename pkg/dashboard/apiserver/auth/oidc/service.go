// Copyright 2024 Chaos Mesh Authors.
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

package oidc

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync"

	gooidc "github.com/coreos/go-oidc/v3/oidc"
	"github.com/gin-gonic/gin"
	"github.com/go-logr/logr"
	"golang.org/x/oauth2"
	"gorm.io/gorm"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
	"github.com/chaos-mesh/chaos-mesh/pkg/dashboard/apiserver/auth/browser"
)

type Service struct{ *browser.Service }

type provider struct {
	issuer              string
	client              *http.Client
	authorizationParams map[string]string
	mu                  sync.Mutex
	oauth               oauth2.Config
	verifier            *gooidc.IDTokenVerifier
	pkce                bool
}

func NewService(conf *config.ChaosDashboardConfig, logger logr.Logger, db *gorm.DB) (*Service, error) {
	if !conf.SecurityMode || !conf.OidcSecurityMode {
		return &Service{}, nil
	}
	root, err := url.Parse(conf.RootURL)
	if err != nil {
		return nil, err
	}
	if root.Hostname() == "" || root.User != nil || (root.Scheme != "https" && root.Scheme != "http") || root.RawQuery != "" || root.ForceQuery || root.Fragment != "" {
		return nil, errors.New("OIDC requires an absolute HTTP or HTTPS dashboard root URL")
	}
	if conf.OidcIssuerURL == "" || conf.OidcClientID == "" || conf.OidcClientSecret == "" {
		return nil, errors.New("OIDC requires an issuer URL, client ID and client secret")
	}
	scopes := strings.Fields(conf.OidcScopes)
	if len(scopes) == 0 {
		scopes = []string{gooidc.ScopeOpenID}
	} else if !slices.Contains(scopes, gooidc.ScopeOpenID) {
		return nil, errors.New("OIDC_SCOPES must include openid")
	}
	var authorizationParams map[string]string
	if conf.OidcAuthorizationParams != "" {
		if err := json.Unmarshal([]byte(conf.OidcAuthorizationParams), &authorizationParams); err != nil {
			return nil, fmt.Errorf("invalid OIDC_AUTHORIZATION_PARAMS: %w", err)
		}
		for name, value := range authorizationParams {
			if name != "access_type" && name != "prompt" {
				return nil, fmt.Errorf("unsupported OIDC authorization parameter %q", name)
			}
			if strings.TrimSpace(value) == "" {
				return nil, fmt.Errorf("OIDC authorization parameter %q must not be empty", name)
			}
		}
	}
	client := &http.Client{Timeout: browser.ProviderTimeout}
	if conf.OidcCaFile != "" {
		pem, err := os.ReadFile(conf.OidcCaFile)
		if err != nil {
			return nil, err
		}
		pool := x509.NewCertPool()
		if !pool.AppendCertsFromPEM(pem) {
			return nil, errors.New("OIDC CA file contains no certificates")
		}
		transport := http.DefaultTransport.(*http.Transport).Clone()
		transport.TLSClientConfig = &tls.Config{RootCAs: pool}
		client.Transport = transport
	}
	p := &provider{
		issuer:              conf.OidcIssuerURL,
		client:              client,
		authorizationParams: authorizationParams,
		oauth: oauth2.Config{
			ClientID:     conf.OidcClientID,
			ClientSecret: conf.OidcClientSecret,
			RedirectURL:  root.JoinPath("api/auth/oidc/callback").String(),
			Scopes:       scopes,
		},
	}
	keyContext := "chaos-dashboard/oidc-session/v1\x00" + p.issuer + "\x00" + p.oauth.ClientID
	service, err := browser.New("oidc", root, conf.OidcClientSecret, keyContext, p, logger.WithName("oidc auth api"), db)
	if err != nil {
		return nil, err
	}
	return &Service{service}, nil
}

func Register(r *gin.RouterGroup, s *Service, conf *config.ChaosDashboardConfig) {
	if conf.SecurityMode && conf.OidcSecurityMode {
		s.Register(r)
	}
}

// Discover lazily so an unavailable issuer does not prevent Dashboard startup.
// Keep one verifier per configuration so its signing key cache survives requests.
func (p *provider) discover(ctx context.Context) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.verifier != nil {
		return nil
	}
	issuer, err := gooidc.NewProvider(ctx, p.issuer)
	if err != nil {
		return err
	}
	var metadata struct {
		KeySetURL        string   `json:"jwks_uri"`
		ChallengeMethods []string `json:"code_challenge_methods_supported"`
	}
	if err := issuer.Claims(&metadata); err != nil {
		return err
	}
	endpoint := issuer.Endpoint()
	if endpoint.AuthURL == "" || endpoint.TokenURL == "" || metadata.KeySetURL == "" {
		return errors.New("OIDC discovery is missing a required endpoint")
	}
	p.pkce = slices.Contains(metadata.ChallengeMethods, "S256")
	p.oauth.Endpoint = endpoint
	p.verifier = issuer.Verifier(&gooidc.Config{ClientID: p.oauth.ClientID})
	return nil
}

func (p *provider) AuthorizationURL(ctx context.Context, state, verifier string) (string, error) {
	if err := p.discover(gooidc.ClientContext(ctx, p.client)); err != nil {
		return "", err
	}
	opts := make([]oauth2.AuthCodeOption, 0, len(p.authorizationParams)+1)
	for name, value := range p.authorizationParams {
		opts = append(opts, oauth2.SetAuthURLParam(name, value))
	}
	if p.pkce {
		opts = append(opts, oauth2.S256ChallengeOption(verifier))
	}
	return p.oauth.AuthCodeURL(state, opts...), nil
}

func (p *provider) Exchange(ctx context.Context, code, verifier string) (*browser.Token, error) {
	ctx = gooidc.ClientContext(ctx, p.client)
	if err := p.discover(ctx); err != nil {
		return nil, err
	}
	var opts []oauth2.AuthCodeOption
	if p.pkce {
		opts = append(opts, oauth2.VerifierOption(verifier))
	}
	token, err := p.oauth.Exchange(ctx, code, opts...)
	if err != nil {
		return nil, err
	}
	raw, _ := token.Extra("id_token").(string)
	return p.identity(ctx, raw, token.RefreshToken, "")
}

func (p *provider) Refresh(ctx context.Context, previous *browser.Token) (*browser.Token, error) {
	ctx = gooidc.ClientContext(ctx, p.client)
	if err := p.discover(ctx); err != nil {
		return nil, err
	}
	raw, refresh := previous.PendingIDToken, previous.RefreshToken
	if raw == "" {
		token, err := p.oauth.TokenSource(ctx, &oauth2.Token{RefreshToken: refresh}).Token()
		if err != nil {
			return nil, err
		}
		raw, _ = token.Extra("id_token").(string)
		refresh = token.RefreshToken
	}
	identity, err := p.identity(ctx, raw, refresh, previous.Subject)
	if err != nil && !errors.Is(err, browser.ErrNoSession) {
		// Persist the rotated refresh token and retry verification before using the ID token.
		return &browser.Token{Token: oauth2.Token{RefreshToken: refresh}, PendingIDToken: raw, Subject: previous.Subject}, err
	}
	return identity, err
}

func (p *provider) identity(ctx context.Context, raw, refresh, subject string) (*browser.Token, error) {
	id, err := p.verifier.Verify(ctx, raw)
	if err != nil {
		// go-oidc v3.11 formats key-set errors without wrapping them. A failed
		// JWKS fetch can recover, while invalid claims or signatures cannot.
		if ctx.Err() != nil || strings.HasPrefix(err.Error(), "failed to verify signature: fetching keys ") {
			return nil, err
		}
		return nil, browser.ErrNoSession
	}
	var claims struct {
		AuthorizedParty string `json:"azp"`
	}
	if id.Subject == "" || (subject != "" && subject != id.Subject) || id.Claims(&claims) != nil {
		return nil, browser.ErrNoSession
	}
	if (len(id.Audience) > 1 || claims.AuthorizedParty != "") && claims.AuthorizedParty != p.oauth.ClientID {
		return nil, browser.ErrNoSession
	}
	return &browser.Token{Token: oauth2.Token{AccessToken: raw, TokenType: "Bearer", Expiry: id.Expiry, RefreshToken: refresh}, Subject: id.Subject}, nil
}
