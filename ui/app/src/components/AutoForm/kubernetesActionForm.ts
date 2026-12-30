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
import experiments, { type ExperimentKind } from '@/chaosForms/experiments'
import { translate } from '@/i18n/messages'
import type { FieldValues } from 'react-hook-form'

import { experimentDefinition } from '@/lib/experimentCatalog'

import { type AtomFormData, formToRecords } from './formData'
import { netemGroups } from './netem'

const generatedForms = import.meta.glob<{ data: AtomFormData[] }>(
  ['../../chaosForms/*Chaos.ts', '!../../chaosForms/PhysicalMachineChaos.ts'],
  { eager: true },
)

type KubernetesKind = Exclude<ExperimentKind, 'PhysicalMachineChaos'>

export function kubernetesKinds(dnsEnabled: boolean, field?: 'scheduleField' | 'workflowField') {
  return (Object.keys(experiments) as ExperimentKind[]).filter(
    (kind): kind is KubernetesKind =>
      kind !== 'PhysicalMachineChaos' &&
      (kind !== 'DNSChaos' || dnsEnabled) &&
      (!field || Boolean(experiments[kind][field])),
  )
}

export function kubernetesActions(kind: string) {
  return experimentDefinition(kind)?.actions ?? []
}

function moveFirst(fields: AtomFormData[], label?: string) {
  const index = fields.findIndex((field) => field.label === label)
  if (index > 0) fields.unshift(...fields.splice(index, 1))
}

function prepareFields(fields: AtomFormData[], kind: string, action = '', parent?: string): AtomFormData[] {
  const combinedNetworkAction = kind === 'NetworkChaos' && action === 'netem'
  return fields.flatMap<AtomFormData>((field) => {
    const path = parent ? `${parent}.${field.label}` : field.label
    const netemGroup = combinedNetworkAction && netemGroups.includes(field.label)
    if (field.when && !netemGroup && !field.when.includes(action)) return []

    if (field.children) {
      const children = prepareFields(field.children, kind, action, path)
      if (kind === 'NetworkChaos') {
        // Show the actual value (e.g. delay.latency or loss.loss) before optional tuning.
        const primary = field.label === 'delay' ? 'latency' : field.label === 'bandwidth' ? 'rate' : field.label
        moveFirst(children, primary)
      }
      const required = field.required || (['BlockChaos', 'NetworkChaos'].includes(kind) && field.label === action)
      return [{ ...field, children, required }]
    }

    if (kind === 'HTTPChaos' && path === 'replace.body') {
      return [
        {
          field: 'select',
          label: 'bodyEncoding',
          required: true,
          helperText: translate('fault.bodyEncodingHint'),
          value: 'text',
          items: [
            { value: 'text', label: translate('fault.option.plainText') },
            { value: 'base64', label: 'Base64' },
          ],
        },
        { ...field, multiline: true, value: '' },
      ]
    }
    if (
      (kind === 'BlockChaos' && path === 'delay.latency') ||
      (kind === 'IOChaos' && action === 'latency' && path === 'delay') ||
      (kind === 'PodChaos' && action === 'container-kill' && path === 'containerNames') ||
      (kind === 'JVMChaos' && action === path && (action === 'latency' || action === 'exception'))
    )
      return [{ ...field, required: true }]
    return [{ ...field }]
  })
}

export function kubernetesActionFields(kind: string, action?: string, saved?: FieldValues, workflow = false) {
  const generated = generatedForms[`../../chaosForms/${kind}.ts`]?.data ?? []
  // Network targets have their own scope editor.
  const hasTarget = kind === 'NetworkChaos'
  const editable = prepareFields(generated, kind, action)
  // An imported Byteman rule takes precedence even when another action is selected.
  if (kind === 'JVMChaos' && action !== 'ruleData' && saved?.ruleData != null) {
    const rule = generated.find((field) => field.label === 'ruleData')
    if (rule) editable.push({ ...rule, required: false, helperText: translate('fault.ruleDataOverride') })
  }
  if (workflow && kind === 'JVMChaos') {
    const rule = editable.find((field) => field.label === 'name')
    if (rule) rule.label = 'ruleName'
  }
  const isNetem = kind === 'NetworkChaos' && action === 'netem'
  if (isNetem) {
    editable.push({
      field: 'ref',
      label: 'rate',
      children: [{ field: 'text', label: 'rate', value: '', required: true }],
    })
  }
  const inline: AtomFormData[] = []
  const additional: AtomFormData[] = []
  const netem: AtomFormData[] = []
  for (const field of editable) {
    const index = isNetem ? netemGroups.indexOf(field.label) : -1
    if (field.label === 'remoteCluster') additional.push(field)
    else if (index !== -1) netem[index] = field
    else inline.push(field)
  }
  // Keep the chosen action's parameters next to the action selector.
  moveFirst(inline, action)
  return { kind, action, fields: [...inline, ...netem], inline, netem, additional, hasTarget }
}

export function kubernetesActionForm(kind: string, action?: string, saved?: FieldValues, workflow = false) {
  const form = kubernetesActionFields(kind, action, saved, workflow)
  // Netem groups stay disabled until selected in the dialog.
  const fresh = !saved || Object.keys(saved).every((key) => key === 'remoteCluster')
  const initial = formToRecords([...form.inline, ...form.additional], fresh, saved)
  if (action) initial.action = action

  return { ...form, initial }
}
