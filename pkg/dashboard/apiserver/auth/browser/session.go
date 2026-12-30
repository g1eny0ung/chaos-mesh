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
	"sync"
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

func (s *Service) readToken(db *gorm.DB, id string) (*Token, []byte, error) {
	var session sessionRecord
	result := db.Table(s.sessions).Where("id = ? AND expires_at > ?", id, time.Now().Unix()).Limit(1).Find(&session)
	if result.Error != nil {
		return nil, nil, result.Error
	}
	if result.RowsAffected == 0 {
		return nil, nil, ErrNoSession
	}
	data, err := s.cipher.Open(nil, nil, session.Token, []byte(id))
	if err != nil {
		// A rotated client secret invalidates sessions encrypted with the old key.
		return nil, nil, ErrNoSession
	}
	var token Token
	if err := json.Unmarshal(data, &token); err != nil {
		return nil, nil, err
	}
	return &token, session.Token, nil
}

type refreshLock struct {
	mu   sync.Mutex
	refs int
}

var (
	refreshMu    sync.Mutex
	refreshLocks = make(map[string]*refreshLock)
)

func lockRefresh(id string) func() {
	refreshMu.Lock()
	lock := refreshLocks[id]
	if lock == nil {
		lock = &refreshLock{}
		refreshLocks[id] = lock
	}
	lock.refs++
	refreshMu.Unlock()

	lock.mu.Lock()
	return func() {
		lock.mu.Unlock()
		refreshMu.Lock()
		lock.refs--
		if lock.refs == 0 {
			delete(refreshLocks, id)
		}
		refreshMu.Unlock()
	}
}

func (s *Service) activeToken(ctx context.Context, sessionID string) (*Token, error) {
	if sessionID == "" {
		return nil, ErrNoSession
	}
	id := digest(sessionID)
	db := s.db.WithContext(ctx)
	token, _, err := s.readToken(db, id)
	if err != nil || token.usable() {
		return token, err
	}

	unlock := lockRefresh(id)
	defer unlock()
	token, encrypted, err := s.readToken(db, id)
	if err != nil || token.usable() {
		return token, err
	}

	// Once the provider rotates a refresh token, persist its replacement even if the caller disconnects.
	refreshCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*ProviderTimeout)
	defer cancel()
	var refreshed *Token
	var refreshErr error
	if token.RefreshToken != "" {
		providerCtx, cancel := context.WithTimeout(refreshCtx, ProviderTimeout)
		defer cancel()
		refreshed, refreshErr = s.provider.Refresh(providerCtx, token)
		if refreshed == nil && !terminal(refreshErr) {
			return nil, refreshErr
		}
	}

	// Another replica may have replaced the token while the provider was responding.
	db = s.db.WithContext(refreshCtx)
	session := db.Table(s.sessions).Where("id = ? AND token = ?", id, encrypted)
	if refreshed == nil {
		if err := session.Delete(&sessionRecord{}).Error; err != nil {
			return nil, err
		}
		return nil, ErrNoSession
	}

	data, err := s.encryptToken(id, refreshed)
	if err != nil {
		return nil, err
	}
	result := session.Where("expires_at > ?", time.Now().Unix()).UpdateColumn("token", data)
	if result.Error != nil {
		return nil, result.Error
	}
	if result.RowsAffected == 0 {
		token, _, err := s.readToken(db, id)
		if err != nil || token.usable() {
			return token, err
		}
		return nil, ErrNoSession
	}
	return refreshed, refreshErr
}

func terminal(err error) bool {
	if errors.Is(err, ErrNoSession) {
		return true
	}
	var providerError *oauth2.RetrieveError
	return errors.As(err, &providerError) && providerError.ErrorCode == "invalid_grant"
}
