/*
 * Copyright 2026 Chaos Mesh Authors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 */
import { clearOIDCCookies, logoutGCPSession } from '@/api/auth'
import { resetAPIAuthentication } from '@/api/interceptors'
import { useAuthActions, useAuthStore } from '@/zustand/auth'
import { useComponentActions } from '@/zustand/component'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

export function useLogout(onLogout?: () => void) {
  const intl = useIntl()
  const navigate = useNavigate()
  const { removeToken } = useAuthActions()
  const oauthProvider = useAuthStore((state) => state.oauthProvider)
  const { setConfirm } = useComponentActions()

  return () =>
    setConfirm({
      title: intl.formatMessage({ id: 'common.logout' }),
      description: intl.formatMessage({ id: oauthProvider ? 'auth.logoutDescription' : 'common.logoutDesc' }),
      handle: async () => {
        const provider = useAuthStore.getState().oauthProvider
        if (provider === 'gcp') {
          await logoutGCPSession()
        } else if (provider === 'oidc') {
          clearOIDCCookies()
        }

        resetAPIAuthentication()
        removeToken()
        onLogout?.()
        navigate('/auth', { replace: true })
      },
    })
}
