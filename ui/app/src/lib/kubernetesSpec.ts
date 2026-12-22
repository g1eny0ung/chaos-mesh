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
import _ from 'lodash'

import { decodeSelector, encodeSelector, parseKeyValueLabels, parsePairs } from './selectorSpec'
import { objToArrBySep } from './utils'

type Spec = Record<string, any>

export const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

function encodeBody(body: string) {
  let binary = ''
  for (const byte of new TextEncoder().encode(body)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const httpMaps = ['request_headers', 'response_headers']
const stringMaps = [...httpMaps, 'headers', 'queries']

function asPairEntries(value?: string[][]) {
  return (value ?? []).map(([key, item]) => `${key}: ${item}`)
}

// Generated controls clear to null, leaving imported empty strings distinct from an unset field.
function omitEmptyKubernetesFields(value: any): any {
  if (value == null) return undefined
  if (Array.isArray(value)) {
    const entries = value.flatMap((entry) => {
      if (entry && !Array.isArray(entry) && typeof entry === 'object') {
        const cleaned = omitEmptyKubernetesFields(entry)
        return cleaned === undefined ? [] : [cleaned]
      }
      return [entry]
    })
    return entries.length ? entries : undefined
  }
  if (typeof value !== 'object') return value

  const fields = Object.entries(value).flatMap(([key, child]) => {
    if (key === 'selector') return [[key, child]]
    if (_.isPlainObject(child) && stringMaps.includes(key)) {
      return Object.keys(child as object).length ? [[key, child]] : []
    }
    const cleaned = omitEmptyKubernetesFields(child)
    return cleaned === undefined ? [] : [[key, cleaned]]
  })

  return fields.length ? Object.fromEntries(fields) : undefined
}

export function normalizeStressngArguments(spec: Spec) {
  if (typeof spec.stressngStressors !== 'string') return
  const raw = spec.stressngStressors.trim()
  if (raw) spec.stressngStressors = raw
  else delete spec.stressngStressors
}

export function decodeKubernetesSpec(kind: string, source: Spec): Spec {
  const spec = { ...source }
  if (kind === 'StressChaos') normalizeStressngArguments(spec)
  if (spec.selector) spec.selector = decodeSelector('k8s', spec.selector)
  if (kind === 'NetworkChaos' && spec.target?.selector) {
    spec.target = { ...spec.target, selector: decodeSelector('k8s', spec.target.selector) }
  }
  if (kind === 'HTTPChaos') {
    delete spec.action
    for (const key of httpMaps) spec[key] = objToArrBySep(spec[key] ?? {}, ': ')
    if (spec.replace) {
      spec.replace = {
        ...spec.replace,
        bodyEncoding: spec.replace.body === undefined ? 'text' : 'base64',
        headers: objToArrBySep(spec.replace.headers ?? {}, ': '),
        queries: objToArrBySep(spec.replace.queries ?? {}, ': '),
      }
    }
    if (spec.patch) {
      spec.patch = {
        ...spec.patch,
        headers: asPairEntries(spec.patch.headers),
        queries: asPairEntries(spec.patch.queries),
      }
    }
  }
  return spec
}

export function encodeKubernetesSpec(kind: string, source: Spec): Spec {
  const { address: _address, ...spec } = source
  if (spec.duration === '') delete spec.duration
  if (spec.mode && typeof spec.value === 'string') spec.value = spec.value.trim() || undefined
  if (kind === 'StressChaos') normalizeStressngArguments(spec)
  if (spec.selector) spec.selector = encodeSelector('k8s', spec.selector)
  if (kind === 'NetworkChaos' && spec.target?.selector) {
    spec.target = { ...spec.target, selector: encodeSelector('k8s', spec.target.selector) }
    if (typeof spec.target.value === 'string') spec.target.value = spec.target.value.trim() || undefined
  }
  if (kind === 'HTTPChaos') {
    delete spec.action
    for (const key of httpMaps) spec[key] = parseKeyValueLabels(spec[key])
    if (spec.replace) {
      const { body, bodyEncoding, ...replace } = spec.replace
      spec.replace = {
        ...replace,
        body: bodyEncoding === 'text' ? (body ? encodeBody(body) : undefined) : body,
        headers: parseKeyValueLabels(spec.replace.headers),
        queries: parseKeyValueLabels(spec.replace.queries),
      }
    }
    if (spec.patch) {
      spec.patch = { ...spec.patch, headers: parsePairs(spec.patch.headers), queries: parsePairs(spec.patch.queries) }
    }
  }
  return omitEmptyKubernetesFields(spec) ?? {}
}
