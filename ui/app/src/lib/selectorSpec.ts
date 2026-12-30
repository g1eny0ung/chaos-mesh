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
import { selectorFields } from '@/chaosForms/selectors'
import {
  V1LabelSelectorOperator,
  type V1LabelSelectorRequirement,
  type V1alpha1PhysicalMachineSelectorSpec,
  type V1alpha1PodSelectorSpec,
} from '@/openapi/index.schemas'
import type { Env } from '@/zustand/experiment'
import isEqual from 'lodash/isEqual'

export type SelectorSpec = V1alpha1PodSelectorSpec & V1alpha1PhysicalMachineSelectorSpec
export type SelectorKey = keyof SelectorSpec
export type SelectorForm = Partial<Record<Exclude<SelectorKey, 'expressionSelectors'>, string[]>> & {
  expressionSelectors?: V1LabelSelectorRequirement[]
}

export function fieldsForSelector(env: Env) {
  return Object.entries(selectorFields[env]) as [SelectorKey, 'list' | 'map' | 'targets' | 'expressions'][]
}

export function selectorLabel(key: SelectorKey) {
  if (key === 'physicalMachines') return 'physic.physicalMachines'
  return `k8s.${key === 'namespaces' ? 'namespaceSelectors' : key}`
}

export function objToArrBySep(obj: Record<string, string | string[]>, separator: string) {
  return Object.entries(obj).flatMap(([key, value]) =>
    (Array.isArray(value) ? value : [value]).map((item) => `${key}${separator}${item}`),
  )
}

export function parsePairs(entries: string[] = []) {
  return entries.map((entry) => {
    const colon = entry.indexOf(':')
    return colon < 0 ? [entry.trim(), ''] : [entry.slice(0, colon).trim(), entry.slice(colon + 1).replace(/^ /, '')]
  })
}

export function parseKeyValueLabels(entries?: string[]) {
  return Object.fromEntries(parsePairs(entries))
}

export function takesExpressionValues(operator?: string) {
  return operator === 'In' || operator === 'NotIn'
}

export function decodeSelector(env: Env, spec: SelectorSpec): SelectorForm {
  const form: SelectorForm = {}
  for (const [key, shape] of fieldsForSelector(env)) {
    if (key === 'expressionSelectors') {
      if (spec[key]?.length) {
        form[key] = spec[key].map((item) => ({
          ...item,
          values: (item.values ?? []).map((value) => (value === '' ? '""' : value)),
        }))
      }
    } else {
      const value = spec[key]
      if (value) form[key] = Array.isArray(value) ? value : objToArrBySep(value, shape === 'targets' ? ':' : ': ')
    }
  }
  return form
}

export function encodeSelector(env: Env, form: SelectorForm = {}): SelectorSpec {
  const entries: [string, unknown][] = []
  for (const [key, shape] of fieldsForSelector(env)) {
    const value = form[key]
    if (!value?.length) continue
    if (key === 'expressionSelectors') {
      entries.push([
        key,
        form.expressionSelectors!.map(({ key, operator, values }) => ({
          key,
          operator,
          ...(takesExpressionValues(operator) && { values: values?.map((v) => (v === '""' ? '' : v)) }),
        })),
      ])
    } else if (shape === 'map') {
      entries.push([key, parseKeyValueLabels(form[key]!)])
    } else if (shape === 'targets') {
      const targets = new Map<string, string[]>()
      for (const entry of form[key]!) {
        const [namespace, name] = entry.split(':').map((part) => part.trim())
        const names = targets.get(namespace) ?? []
        names.push(name)
        targets.set(namespace, names)
      }
      entries.push([key, Object.fromEntries(targets)])
    } else {
      entries.push([key, value])
    }
  }
  return Object.fromEntries(entries)
}

export function selectorIssue(env: Env, form: SelectorForm, workflowSelector?: SelectorForm) {
  for (const [key, shape] of fieldsForSelector(env)) {
    if (key === 'expressionSelectors') {
      for (const [index, expression] of (form.expressionSelectors ?? []).entries()) {
        const problem = { key, message: 'expressionError', index }
        if (!expression.key?.trim()) return { ...problem, field: 'key' }
        if (!Object.values(V1LabelSelectorOperator).includes(expression.operator!))
          return { ...problem, field: 'operator' }
        if (takesExpressionValues(expression.operator) !== Boolean(expression.values?.length))
          return { ...problem, field: 'values' }
      }
    } else if (shape === 'targets' && form[key]?.some((entry) => !/^[^\s:]+:[^\s:]+$/.test(entry))) {
      return { key, message: 'targetError' }
    } else if (shape === 'map' && form[key]?.some((entry) => !/^[^:\s][^:]*:/.test(entry))) {
      return { key, message: 'mapError' }
    }
  }
  if (env === 'k8s' && !form.namespaces?.length && !form.pods?.length) {
    // An imported selector can inherit the workflow namespace. Keep that scope
    // only while the selector itself is unchanged.
    if (
      workflowSelector &&
      Object.values(form).some((v) => v?.length) &&
      isEqual(encodeSelector(env, form), encodeSelector(env, workflowSelector))
    )
      return
    return { key: 'namespaces', message: 'namespaceError' }
  }
  if (env === 'physic' && !fieldsForSelector(env).some(([key]) => form[key]?.length))
    return { key: 'namespaces', message: 'hostScopeError' }
}
