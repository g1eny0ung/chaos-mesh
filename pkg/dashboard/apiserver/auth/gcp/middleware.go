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
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"

	"github.com/chaos-mesh/chaos-mesh/pkg/dashboard/apiserver/auth/browser"
)

const googleUserInfoURL = "https://www.googleapis.com/oauth2/v2/userinfo"

func (s *Service) account(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != "gcp" {
		authError(c, http.StatusForbidden)
		return
	}
	token := s.RequireToken(c)
	if token == nil {
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), browser.ProviderTimeout)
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
