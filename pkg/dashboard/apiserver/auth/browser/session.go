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
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"time"

	"golang.org/x/oauth2"
	"gorm.io/gorm"
)

var ErrNoSession = errors.New("no active browser session")

type loginRecord struct {
	ID        string `gorm:"primaryKey;size:64"`
	ExpiresAt int64  `gorm:"index"`
}

type sessionRecord struct {
	ID        string `gorm:"primaryKey;size:64"`
	ExpiresAt int64  `gorm:"index"`
	Token     []byte
}

func (t *Token) usable() bool {
	if t.Subject != "" {
		return t.AccessToken != "" && time.Now().Before(t.Expiry)
	}
	return t.Valid()
}

func digest(value string) string {
	h := sha256.Sum256([]byte(value))
	return hex.EncodeToString(h[:])
}

func (s *Service) cleanupExpired(db *gorm.DB) {
	// Bound cleanup work per new login, including on databases without DELETE LIMIT.
	for _, table := range []string{s.logins, s.sessions} {
		var ids []string
		err := db.Table(table).Where("expires_at <= ?", time.Now().Unix()).Order("expires_at, id").Limit(64).Pluck("id", &ids).Error
		if err == nil && len(ids) != 0 {
			err = db.Table(table).Delete(&loginRecord{}, "id IN ?", ids).Error
		}
		if err != nil {
			s.logger.Error(err, "Failed to clean expired OAuth records")
		}
	}
}

func (s *Service) encryptToken(id string, token *Token) ([]byte, error) {
	data, err := json.Marshal(token)
	if err != nil {
		return nil, err
	}
	return s.cipher.Seal(nil, nil, data, []byte(id)), nil
}

func (s *Service) readToken(db *gorm.DB, id string) (*Token, error) {
	var session sessionRecord
	result := db.Table(s.sessions).Where("id = ? AND expires_at > ?", id, time.Now().Unix()).Limit(1).Find(&session)
	if result.Error != nil {
		return nil, result.Error
	}
	if result.RowsAffected == 0 {
		return nil, ErrNoSession
	}
	data, err := s.cipher.Open(nil, nil, session.Token, []byte(id))
	if err != nil {
		// A rotated client secret invalidates sessions encrypted with the old key.
		return nil, ErrNoSession
	}
	var token Token
	if err := json.Unmarshal(data, &token); err != nil {
		return nil, err
	}
	return &token, nil
}

func (s *Service) activeToken(ctx context.Context, sessionID string) (*Token, error) {
	if sessionID == "" {
		return nil, ErrNoSession
	}
	id := digest(sessionID)
	db := s.db.WithContext(ctx)
	token, err := s.readToken(db, id)
	if err != nil || token.usable() {
		return token, err
	}

	// Once the provider rotates a refresh token, persist its replacement even if the caller disconnects.
	refreshCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*ProviderTimeout)
	defer cancel()
	var refreshErr error
	err = s.db.WithContext(refreshCtx).Transaction(func(tx *gorm.DB) error {
		// Take the write lock before reading again. Another replica may already have
		// rotated the refresh token or deleted the session while we waited.
		session := tx.Table(s.sessions).Where("id = ?", id)
		if err := session.UpdateColumn("expires_at", gorm.Expr("expires_at")).Error; err != nil {
			return err
		}
		token, err = s.readToken(tx, id)
		if err != nil || token.usable() {
			return err
		}
		if token.RefreshToken != "" {
			providerCtx, cancel := context.WithTimeout(refreshCtx, ProviderTimeout)
			defer cancel()
			token, refreshErr = s.provider.Refresh(providerCtx, token)
			if token != nil {
				data, err := s.encryptToken(id, token)
				if err != nil {
					return err
				}
				result := session.Where("expires_at > ?", time.Now().Unix()).UpdateColumn("token", data)
				if result.Error == nil && result.RowsAffected == 0 {
					return ErrNoSession
				}
				return result.Error
			}
			if !terminal(refreshErr) {
				return refreshErr
			}
		}
		// Commit the deletion even though this request must return unauthenticated.
		token = nil
		return tx.Table(s.sessions).Delete(&sessionRecord{}, "id = ?", id).Error
	})
	if err != nil {
		return nil, err
	}
	if token == nil {
		return nil, ErrNoSession
	}
	return token, refreshErr
}

func terminal(err error) bool {
	if errors.Is(err, ErrNoSession) {
		return true
	}
	var providerError *oauth2.RetrieveError
	return errors.As(err, &providerError) && providerError.ErrorCode == "invalid_grant"
}
