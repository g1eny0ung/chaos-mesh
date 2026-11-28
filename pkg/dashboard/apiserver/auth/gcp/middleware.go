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
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
)

const googleUserInfoURL = "https://www.googleapis.com/oauth2/v2/userinfo"

func (s *Service) Middleware(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != "gcp" {
		c.Next()
		return
	}

	c.Header("Cache-Control", "no-store")
	if token := s.requireToken(c); token != nil {
		token.SetAuthHeader(c.Request)
		c.Next()
	}
}

func (s *Service) requireToken(c *gin.Context) *oauth2.Token {
	sessionID, _ := c.Cookie(s.sessionCookie)
	token, err := s.activeToken(c.Request.Context(), sessionID)
	if errors.Is(err, errNoSession) {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
			"type":    "error.api.gcp_session_expired",
			"message": http.StatusText(http.StatusUnauthorized),
		})
		return nil
	}
	if err != nil {
		authError(c, http.StatusServiceUnavailable)
		return nil
	}
	return token
}

func (s *Service) sessionStatus(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != "gcp" {
		authError(c, http.StatusForbidden)
		return
	}
	sessionID, _ := c.Cookie(s.sessionCookie)
	_, err := s.activeToken(c.Request.Context(), sessionID)
	if err != nil && !errors.Is(err, errNoSession) {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	c.JSON(http.StatusOK, gin.H{"authenticated": err == nil})
}

func (s *Service) account(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != "gcp" {
		authError(c, http.StatusForbidden)
		return
	}
	token := s.requireToken(c)
	if token == nil {
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), providerTimeout)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, googleUserInfoURL, nil)
	if err != nil {
		authError(c, http.StatusInternalServerError)
		return
	}
	token.SetAuthHeader(request)
	response, err := oauth2.NewClient(ctx, nil).Do(request)
	if err != nil {
		authError(c, http.StatusBadGateway)
		return
	}
	defer response.Body.Close()

	var account struct {
		Email string `json:"email"`
	}
	if response.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(response.Body, 8<<10)).Decode(&account) != nil {
		authError(c, http.StatusBadGateway)
		return
	}
	c.JSON(http.StatusOK, account)
}

func authError(c *gin.Context, status int) {
	c.AbortWithStatusJSON(status, gin.H{"message": http.StatusText(status)})
}
