/*
 * Copyright 2022 Chaos Mesh Authors.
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
import type { QueryStatus } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

export function isPrivilegeError(type: unknown) {
  return type === 'error.api.no_cluster_privilege' || type === 'error.api.no_namespace_privilege'
}

export function isPermissionDenied(error: unknown) {
  return (
    isAxiosError<{ type?: string }>(error) &&
    (error.response?.status === 403 || isPrivilegeError(error.response?.data?.type))
  )
}

export function isNotFound(error: unknown) {
  return isAxiosError(error) && error.response?.status === 404
}

export function retryUnlessPermissionDenied(maxRetries: number) {
  return (failureCount: number, error: unknown) => failureCount < maxRetries && !isPermissionDenied(error)
}

export const resourceQueryOptions = { query: { retry: retryUnlessPermissionDenied(1) } }

export function resourceDetailRefetchInterval({ state }: { state: { status: QueryStatus } }) {
  return state.status === 'success' ? 5_000 : false
}

export enum Stale {
  DAY = 86400 * 1000,
}
