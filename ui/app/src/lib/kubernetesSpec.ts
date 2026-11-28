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

import { experimentDefinition } from './experimentCatalog'
import { decodeSelector, encodeSelector, parseKeyValueLabels } from './selectorSpec'

type Spec = Record<string, any>

const httpMaps = ['request_headers', 'response_headers']
const stringMaps = [...httpMaps, 'headers', 'queries']

function asEntries(value?: Record<string, string | number>) {
  return Object.entries(value ?? {}).map(([key, item]) => `${key}: ${item}`)
}

function asPairEntries(value?: string[][]) {
  return (value ?? []).map(([key, item]) => `${key}: ${item}`)
}

function parseEntries(value: unknown) {
  return Array.isArray(value) ? parseKeyValueLabels(value) : value
}

function parsePairs(value: unknown) {
  if (!Array.isArray(value)) return value

  return value.map((entry) => {
    if (Array.isArray(entry)) return entry
    const separator = entry.indexOf(':')
    return separator < 0
      ? [entry.trim(), '']
      : [entry.slice(0, separator).trim(), entry.slice(separator + 1).replace(/^ /, '')]
  })
}

export function omitEmptyKubernetesFields(value: any): any {
  if (value == null || value === '') return undefined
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

export function decodeKubernetesSpec(kind: string, source: Spec): Spec {
  const spec = { ...source }
  if (spec.selector) spec.selector = decodeSelector('k8s', spec.selector)
  if (kind === 'NetworkChaos' && spec.target?.selector) {
    spec.target = { ...spec.target, selector: decodeSelector('k8s', spec.target.selector) }
  }
  if (kind === 'HTTPChaos') {
    if (!experimentDefinition(kind)?.hasAction) delete spec.action
    for (const key of httpMaps) spec[key] = asEntries(spec[key])
    if (spec.replace) {
      spec.replace = {
        ...spec.replace,
        headers: asEntries(spec.replace.headers),
        queries: asEntries(spec.replace.queries),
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
  if (spec.selector) spec.selector = encodeSelector('k8s', spec.selector)
  if (kind === 'NetworkChaos' && spec.target?.selector) {
    spec.target = { ...spec.target, selector: encodeSelector('k8s', spec.target.selector) }
  }
  if (kind === 'HTTPChaos') {
    if (!experimentDefinition(kind)?.hasAction) delete spec.action
    for (const key of httpMaps) spec[key] = parseEntries(spec[key])
    if (spec.replace) {
      spec.replace = {
        ...spec.replace,
        headers: parseEntries(spec.replace.headers),
        queries: parseEntries(spec.replace.queries),
      }
    }
    if (spec.patch) {
      spec.patch = { ...spec.patch, headers: parsePairs(spec.patch.headers), queries: parsePairs(spec.patch.queries) }
    }
  }
  return omitEmptyKubernetesFields(spec) ?? {}
}
