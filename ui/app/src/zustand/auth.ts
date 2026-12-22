/*
 * Copyright 2025 Chaos Mesh Authors.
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
import type { OAuthProvider } from '@/api/auth'
import { applyNSParam, resetAPIAuthentication } from '@/api/interceptors'
import { create } from 'zustand'
import { combine } from 'zustand/middleware'

import LS from '@/lib/localStorage'

export interface DashboardToken {
  name: string
  token: string
}

// Older dashboards saved a list and the name of the active entry.
export function getSavedToken(): DashboardToken | null {
  const name = LS.get('token-name')
  if (!name) return null

  try {
    const tokens: DashboardToken[] = LS.getObj('token')
    const token = tokens.find((entry) => entry.name === name)?.token?.trim()
    return token ? { name, token } : null
  } catch {
    return null
  }
}

export function saveToken(token: DashboardToken) {
  LS.setObj('token', [token])
  LS.set('token-name', token.name)
}

export const useAuthStore = create(
  combine(
    {
      initialized: false,
      namespace: '',
      activeToken: null as DashboardToken | null,
      oauthProvider: null as OAuthProvider | null,
    },
    (set) => ({
      actions: {
        finishInitialization: (oauthProvider: OAuthProvider | null, activeToken: DashboardToken | null) =>
          set({ initialized: true, oauthProvider, activeToken }),
        setNamespace: (namespace: string) => {
          applyNSParam(namespace)
          set({ namespace })
          LS.set('global-namespace', namespace)
        },
        removeToken: () => {
          resetAPIAuthentication()
          applyNSParam('')
          set({ activeToken: null, oauthProvider: null, namespace: '' })
          LS.remove('token')
          LS.remove('token-name')
        },
      },
    }),
  ),
)

export const useSignedIn = () => useAuthStore((state) => !!(state.activeToken || state.oauthProvider))
export const useAuthActions = () => useAuthStore((state) => state.actions)
