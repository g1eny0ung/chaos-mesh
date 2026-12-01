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
	"errors"
	"net"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-logr/logr"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
	"gorm.io/gorm"

	"github.com/chaos-mesh/chaos-mesh/pkg/config"
	"github.com/chaos-mesh/chaos-mesh/pkg/dashboard/apiserver/auth/browser"
)

type Service struct{ *browser.Service }
type googleProvider struct{ oauth2.Config }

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

	provider := &googleProvider{oauth2.Config{
		ClientID:     conf.GcpClientID,
		ClientSecret: conf.GcpClientSecret,
		RedirectURL:  root.JoinPath("api/auth/gcp/callback").String(),
		Scopes: []string{
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/container.read-only",
		},
		Endpoint: google.Endpoint,
	}}
	s, err := browser.New("gcp", root, conf.GcpClientSecret, "chaos-dashboard/gcp-session/v1", provider, logger.WithName("gcp auth api"), db)
	if err != nil {
		return nil, err
	}
	return &Service{s}, nil
}

func Register(r *gin.RouterGroup, s *Service, conf *config.ChaosDashboardConfig) {
	if !conf.SecurityMode || !conf.GcpSecurityMode {
		return
	}
	s.Register(r).GET("/account", s.account)
}

func (p *googleProvider) AuthorizationURL(_ context.Context, state, verifier string) (string, error) {
	return p.AuthCodeURL(state, oauth2.AccessTypeOffline, oauth2.ApprovalForce, oauth2.S256ChallengeOption(verifier)), nil
}

func (p *googleProvider) Exchange(ctx context.Context, code, verifier string) (*browser.Token, error) {
	token, err := p.Config.Exchange(ctx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		return nil, err
	}
	return &browser.Token{Token: *token}, nil
}

func (p *googleProvider) Refresh(ctx context.Context, previous *browser.Token) (*browser.Token, error) {
	token, err := p.TokenSource(ctx, &previous.Token).Token()
	if err != nil {
		return nil, err
	}
	return &browser.Token{Token: *token}, nil
}
