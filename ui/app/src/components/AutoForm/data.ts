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
import type { HttpHeader } from '@/openapi/index.schemas'
import type { Env } from '@/zustand/experiment'
import _ from 'lodash'
import type { FieldValues } from 'react-hook-form'

import { data as scheduleDefaults } from '@/components/Schedule/types'

import { fieldsForSelector } from '@/lib/selectorSpec'

export const podPhases = ['Pending', 'Running', 'Succeeded', 'Failed', 'Unknown']

export const scopeInitialValues = (env: Env, useHostSelector = true) => ({
  // Explicit empty controls prevent a re-enabled target from inheriting imported filters.
  ...((env === 'k8s' || useHostSelector) && {
    selector: Object.fromEntries(fieldsForSelector(env).map(([key]) => [key, []])),
  }),
  mode: 'all',
  value: '',
})

export const scheduleInitialValues = scheduleDefaults

export const removeScheduleValues = (values: FieldValues) =>
  _.omit(values, ['scheduled', 'duration', ...Object.keys(scheduleInitialValues)])

export function formatRequestHeaders(headers: HttpHeader = {}) {
  return Object.entries(headers)
    .flatMap(([key, values]) => values.map((value) => `${key}: ${value}`))
    .join('\n')
}

export function parseRequestHeaders(text: string): HttpHeader | undefined {
  const headers = new Map<string, string[]>()
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const colon = line.indexOf(':')
    const key = line.slice(0, colon).trim()
    if (colon < 1 || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key)) return
    const values = headers.get(key) ?? []
    values.push(line.slice(colon + 1).trim())
    headers.set(key, values)
  }
  return Object.fromEntries(headers)
}

export function statusCheckSpec({ statusCheck: initial, requestHeaders }: FieldValues) {
  const statusCheck = structuredClone(initial)
  const { http } = statusCheck
  if (http.method == null) delete http.method
  if (http.body == null) delete http.body
  if (requestHeaders !== undefined && requestHeaders !== formatRequestHeaders(http.headers)) {
    if (requestHeaders.trim()) http.headers = parseRequestHeaders(requestHeaders)
    else delete http.headers
  }
  http.url = http.url.trim()
  http.criteria.statusCode = http.criteria.statusCode.trim()
  if (!http.criteria.expression?.trim()) delete http.criteria.expression
  if (statusCheck.duration) statusCheck.duration = statusCheck.duration.trim()
  return { type: 'HTTP' as const, ..._.omitBy(statusCheck, (value) => value == null || value === '') }
}
