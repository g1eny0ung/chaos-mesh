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
import experiments, { type ExperimentKind } from '@/formik/experiments'
import { eval as expEval, parse } from 'expression-eval'
import type { FormikValues } from 'formik'
import mergeWith from 'lodash/mergeWith'
import startCase from 'lodash/startCase'

import { experimentDefinition } from '@/lib/experimentCatalog'

import { type AtomFormData, formToRecords } from './fields'

const generatedForms = import.meta.glob<{ data: AtomFormData[] }>(
  ['../../formik/*Chaos.ts', '!../../formik/PhysicalMachineChaos.ts'],
  { eager: true },
)

export type KubernetesKind = Exclude<ExperimentKind, 'PhysicalMachineChaos'>

export function kubernetesKinds(dnsEnabled: boolean, field?: 'scheduleField' | 'workflowField') {
  return (Object.keys(experiments) as ExperimentKind[]).filter(
    (kind): kind is KubernetesKind =>
      kind !== 'PhysicalMachineChaos' &&
      (kind !== 'DNSChaos' || dnsEnabled) &&
      (!field || Boolean(experiments[kind][field])),
  )
}

const displayTerms = [
  'AWS',
  'CA',
  'CPU',
  'EC2',
  'GC',
  'GID',
  'ID',
  'IDs',
  'IP',
  'LUN',
  'MySQL',
  'OOM',
  'PID',
  'SQL',
  'TLS',
  'UID',
  'VM',
]
const displaySpellings = new Map(displayTerms.map((term) => [startCase(term.toLowerCase()).toLowerCase(), term]))

function formatDisplayName(identifier: string, casing: 'sentence' | 'title') {
  return startCase(identifier).replace(/\b[a-z]+(?: \d+\b)?/gi, (word, offset: number) => {
    const lower = word.toLowerCase()
    const lowerOrdinaryWord = casing === 'sentence' && offset > 0 && word !== word.toUpperCase()
    return displaySpellings.get(lower) ?? (lowerOrdinaryWord ? lower : word)
  })
}

export function kubernetesActionName(action: string) {
  return formatDisplayName(action, 'title')
}

export function kubernetesActions(kind: string, selectedAction?: string) {
  return (experimentDefinition(kind)?.actions ?? [])
    .filter((key) => key === selectedAction || kind !== 'NetworkChaos' || key !== 'netem')
    .map((key) => ({ key, name: kubernetesActionName(key) }))
}

function prepareFields(
  fields: AtomFormData[],
  kind: string,
  action: string | undefined,
  parent?: string,
): AtomFormData[] {
  const combinedNetworkAction = kind === 'NetworkChaos' && action === 'netem'
  return fields.flatMap<AtomFormData>((field) => {
    const path = parent ? `${parent}.${field.label}` : field.label
    if (field.when && !combinedNetworkAction && !expEval(parse(field.when), { action })) return []

    const displayLabel = formatDisplayName(field.label, 'sentence')
    if (field.children) {
      return [{ ...field, displayLabel, children: prepareFields(field.children, kind, action, path) }]
    }

    if (kind === 'HTTPChaos') {
      if (field.field === 'text-text' || field.field === 'text-label') {
        return [{ ...field, displayLabel, field: 'label', value: [] }]
      }
      if (path === 'replace.body' || path === 'patch.body.value') {
        return [{ ...field, displayLabel, field: 'textarea', value: '' }]
      }
    }
    if (kind === 'JVMChaos' && path === 'ruleData') {
      return [{ ...field, displayLabel, field: 'textarea', value: '' }]
    }

    // Preserve sparsity while allowing an explicitly entered zero or false.
    const value = typeof field.value === 'number' || typeof field.value === 'boolean' ? '' : field.value
    return [{ ...field, displayLabel, value }]
  })
}

export function kubernetesActionForm(kind: string, action?: string, saved?: FormikValues) {
  const generated = generatedForms[`../../formik/${kind}.ts`]?.data ?? []
  const prepared = prepareFields(generated, kind, action)
  const hasTarget = kind === 'NetworkChaos' && prepared.some(({ label }) => label === 'target')
  const isAdvanced = ({ label }: AtomFormData) => label === 'remoteCluster' || label === 'stressngStressors'
  const editable = prepared.filter(({ label }) => !(hasTarget && label === 'target'))
  if (kind === 'NetworkChaos' && action === 'netem') {
    editable.push({
      field: 'ref',
      label: 'rate',
      displayLabel: 'Rate control',
      children: [{ field: 'text', label: 'rate', displayLabel: 'Rate', value: '' }],
    })
  }
  const fields = editable.filter((field) => !isAdvanced(field))
  const additional = editable.filter(isAdvanced)
  const initial = mergeWith(formToRecords(editable), saved, (_, value) => (Array.isArray(value) ? value : undefined))
  if (action) initial.action = action

  return { fields, additional, hasTarget, initial }
}
