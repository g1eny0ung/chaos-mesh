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
import { queryOptions } from '@tanstack/react-query'
import Cookies from 'js-cookie'

import http from './http'
import { Stale } from './queryUtils'

export type OAuthProvider = 'gcp' | 'oidc'

export const sessionHeaders = (provider: OAuthProvider) => ({ 'X-Authorization-Method': provider })

export const tokenHeaders = (token: string) => ({ Authorization: `Bearer ${token}` })

export function validateToken(token: string) {
  return http.post<void>('/common/validate-token', undefined, { headers: tokenHeaders(token) })
}

export async function getSessionProvider(providers: OAuthProvider[], signal: AbortSignal) {
  let failure: unknown
  for (const provider of providers) {
    try {
      const { data } = await http.get<{ authenticated: boolean }>(`/auth/${provider}/session`, {
        headers: sessionHeaders(provider),
        signal,
        timeout: 10000,
      })
      if (data.authenticated) {
        return provider
      }
    } catch (error) {
      if (signal.aborted) {
        throw error
      }
      failure = error
    }
  }
  if (failure) {
    throw failure
  }
  return null
}

async function getGCPEmail(signal: AbortSignal) {
  const { data } = await http.get<{ email?: string }>('/auth/gcp/account', {
    headers: sessionHeaders('gcp'),
    signal,
    validateStatus: (status) => status === 200 || status === 502,
  })
  return data.email || null
}

export const gcpEmailQuery = queryOptions({
  queryKey: ['gcp-account-email'],
  queryFn: ({ signal }) => getGCPEmail(signal),
  staleTime: (query) => (query.state.data ? Stale.DAY : 0),
  gcTime: 0,
  retry: false,
})

export async function logoutSession(provider: OAuthProvider) {
  await http.post(`/auth/${provider}/logout`, undefined, { headers: sessionHeaders(provider) })
}

export function clearLegacyOAuthCookies() {
  for (const name of [
    'access_token',
    'refresh_token',
    'expiry',
    'oidc_access_token',
    'oidc_refresh_token',
    'oidc_expiry',
  ]) {
    Cookies.remove(name)
  }
}
