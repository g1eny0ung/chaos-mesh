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
import { type Alert } from '@/zustand/component'
import { type AxiosError, isCancel } from 'axios'

import { gcpSessionHeaders } from './auth'
import http from './http'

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
      const isPrivilegeError = type === 'no_cluster_privilege' || type === 'no_namespace_privilege'
      const isGCP = error.config?.headers.get('X-Authorization-Method') === 'gcp'
      const isExpiredGCPSession = error.response?.status === 401 && type === 'gcp_session_expired'
      const isTokenError =
        error.response?.status === 401 ||
        (type === 'bad_request' && (message.includes('token') || message.includes('Unauthorized'))) ||
        (type === 'internal_server_error' && message.includes('Unauthorized'))

      if (isPrivilegeError) {
        return Promise.reject(error)
      }

      if (isGCP ? isExpiredGCPSession : isTokenError) {
        openAlert({
          type: 'error',
          message: isGCP ? expiredSessionMessage : 'Please check the validity of the token',
        })
        resetAPIAuthentication()
        removeToken()
      } else {
        openAlert({
          type: 'error',
          message: data?.message || 'An unknown error occurred',
        })
      }

      return Promise.reject(error)
    },
  )

  return () => http.interceptors.response.eject(interceptorId)
}

let tokenInterceptorId: number

type OAuthAuthentication = { method: 'gcp' } | { method: 'oidc'; accessToken: string; expiry: string }

export const applyAPIAuthentication = (authentication: string | OAuthAuthentication) => {
  resetAPIAuthentication()

  const headers =
    typeof authentication === 'string'
      ? { Authorization: `Bearer ${authentication}` }
      : authentication.method === 'gcp'
        ? gcpSessionHeaders
        : {
            'X-Authorization-Method': 'oidc',
            'X-Authorization-AccessToken': authentication.accessToken,
            'X-Authorization-Expiry': authentication.expiry,
          }

  tokenInterceptorId = http.interceptors.request.use((config) => {
    Object.assign(config.headers, headers)

    return config
  })
}

export const resetAPIAuthentication = () => http.interceptors.request.eject(tokenInterceptorId)
