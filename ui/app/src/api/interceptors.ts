/*
 * Copyright 2021 Chaos Mesh Authors.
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
import { translate } from '@/i18n/messages'
import { type Alert } from '@/zustand/component'
import { type AxiosError, isCancel } from 'axios'

import { type OAuthProvider, sessionHeaders, tokenHeaders } from './auth'
import http from './http'
import { isPermissionDenied } from './queryUtils'

interface ErrorData {
  code: number
  type: string
  message: string
  full_text: string
}

export const applyErrorHandling = ({
  openAlert,
  removeToken,
  expiredSessionMessage,
}: {
  openAlert: (alert: Alert) => void
  removeToken: () => void
  expiredSessionMessage: Alert['message']
}) => {
  const interceptorId = http.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ErrorData>) => {
      if (isCancel(error)) {
        return Promise.reject(error)
      }

      const data = error.response?.data
      const type = data?.type?.slice(10) // slice(10): error.api.xxx => xxx
      const message = data?.message ?? ''
      const method = error.config?.headers.get('X-Authorization-Method')
      const isSession = method === 'gcp' || method === 'oidc'
      const isExpiredSession = error.response?.status === 401 && type === `${method}_session_expired`
      const isTokenError =
        error.response?.status === 401 ||
        (type === 'bad_request' && (message.includes('token') || message.includes('Unauthorized'))) ||
        (type === 'internal_server_error' && message.includes('Unauthorized'))

      if (isPermissionDenied(error) || (isSession && error.config?.url === `/auth/${method}/session`)) {
        return Promise.reject(error)
      }

      if (isSession ? isExpiredSession : isTokenError) {
        openAlert({
          type: 'error',
          message: isSession ? expiredSessionMessage : translate('auth.addToken.invalidToken'),
        })
        removeToken()
      } else {
        openAlert({
          type: 'error',
          message: data?.message || translate('common.unknownError'),
        })
      }

      return Promise.reject(error)
    },
  )

  return () => http.interceptors.response.eject(interceptorId)
}

let tokenInterceptorId: number

type OAuthAuthentication = { method: OAuthProvider }

export const applyAPIAuthentication = (authentication: string | OAuthAuthentication) => {
  resetAPIAuthentication()

  const headers =
    typeof authentication === 'string' ? tokenHeaders(authentication) : sessionHeaders(authentication.method)

  tokenInterceptorId = http.interceptors.request.use((config) => {
    if (!config.headers.has('X-Authorization-Method')) {
      Object.assign(config.headers, headers)
    }

    return config
  })
}

export const resetAPIAuthentication = () => http.interceptors.request.eject(tokenInterceptorId)

export const isNamespacedRequest = (url: string) =>
  /^\/(archives|events|experiments|schedules|workflows)(\/|$)/.test(url)

const needsDefaultNamespace = (method: string | undefined, url: string) => {
  if (!isNamespacedRequest(url)) return false
  if (method !== 'get' && !url.startsWith('/archives')) return false
  // Event lists supply repeated namespace parameters through their query hooks.
  if (url === '/events' || url === '/events/page') return false
  // Single experiment archives (and schedule/workflow archive reads) are authorized by their stored UID namespace.
  if (/^\/archives\/[^/]+$/.test(url) && url !== '/archives/schedules' && url !== '/archives/workflows') return false
  if (method === 'get' && /^\/archives\/(workflows|schedules)\/[^/]+$/.test(url)) return false
  return true
}

let nsInterceptorId: number

export const applyNSParam = (ns: string) => {
  if (nsInterceptorId !== undefined) {
    http.interceptors.request.eject(nsInterceptorId)
  }

  if (!ns || ns === 'All') return

  nsInterceptorId = http.interceptors.request.use((config) => {
    const url = config.url ?? ''
    if (needsDefaultNamespace(config.method, url) && config.params?.namespace == null) {
      config.params = { ...config.params, namespace: ns }
    }

    return config
  })
}
