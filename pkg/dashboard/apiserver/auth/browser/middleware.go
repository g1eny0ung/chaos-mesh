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

package browser

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
)

func (s *Service) middleware(c *gin.Context) {
	if c.GetHeader("X-Authorization-Method") != s.method {
		c.Next()
		return
	}

	c.Header("Cache-Control", "no-store")
	if token := s.RequireToken(c); token != nil {
		token.SetAuthHeader(c.Request)
		c.Next()
	}
}

func (s *Service) RequireToken(c *gin.Context) *Token {
	sessionID, _ := c.Cookie(s.sessionCookie)
	token, err := s.activeToken(c.Request.Context(), sessionID)
	if errors.Is(err, ErrNoSession) {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
			"type":    "error.api." + s.method + "_session_expired",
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
	if c.GetHeader("X-Authorization-Method") != s.method {
		authError(c, http.StatusForbidden)
		return
	}
	sessionID, _ := c.Cookie(s.sessionCookie)
	_, err := s.activeToken(c.Request.Context(), sessionID)
	if err != nil && !errors.Is(err, ErrNoSession) {
		authError(c, http.StatusServiceUnavailable)
		return
	}
	c.JSON(http.StatusOK, gin.H{"authenticated": err == nil})
}

func authError(c *gin.Context, status int) {
	c.AbortWithStatusJSON(status, gin.H{"message": http.StatusText(status)})
}
