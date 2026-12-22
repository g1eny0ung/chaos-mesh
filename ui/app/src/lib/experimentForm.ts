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
import type { Env } from '@/zustand/experiment'
import _ from 'lodash'

import { checkNetemInput } from '@/components/AutoForm/netem'
import basicData from '@/components/NewExperimentNext/data/basic'
import { data as scheduleDefaults, splitSchedule } from '@/components/Schedule/types'

import { experimentDefinition } from './experimentCatalog'
import { decodeKubernetesSpec, encodeKubernetesSpec } from './kubernetesSpec'
import { checkPhysicalMachineInput, decodePhysicalMachineSpec, encodePhysicalMachineSpec } from './physicalMachineSpec'
import { parseKeyValueLabels } from './selectorSpec'
import { objToArrBySep } from './utils'

export interface ExperimentFormValues {
  metadata: { name: string; namespace?: string; labels?: string[]; annotations?: string[] }
  spec: Record<string, any>
}

export function defaultNamespace(hasSelector: boolean, spec: ExperimentFormValues['spec']): string {
  return (hasSelector && spec.selector?.namespaces?.[0]) || 'default'
}

export function parseSubmit(
  env: Env,
  kind: string,
  e: ExperimentFormValues,
  options: { useNewPhysicalMachine: boolean; inSchedule?: boolean },
) {
  const type = env === 'physic' ? 'PhysicalMachineChaos' : kind
  const definition = experimentDefinition(type)
  const scheduleField = definition?.scheduleField
  if (options.inSchedule && type && !scheduleField) throw new Error(translate('yamlImport.schedule', { type }))
  const { metadata } = e
  // Keep the selector in the draft when switching kinds, but only send it for supported kinds.
  const spec = definition?.hasSelector === false ? _.omit(e.spec, ['selector', 'mode', 'value']) : e.spec
  const { labels, annotations, ...resourceMetadata } = metadata
  const encode = (values: Record<string, any>) =>
    env === 'physic'
      ? encodePhysicalMachineSpec(values, options.useNewPhysicalMachine)
      : encodeKubernetesSpec(type, values)

  const schedule = options.inSchedule && splitSchedule(spec)

  return {
    apiVersion: 'chaos-mesh.org/v1alpha1',
    ...(type && { kind: options.inSchedule ? 'Schedule' : type }),
    metadata: {
      ...resourceMetadata,
      namespace: metadata.namespace || defaultNamespace(env === 'k8s', spec),
      ...(labels?.length && { labels: parseKeyValueLabels(labels) }),
      ...(annotations?.length && { annotations: parseKeyValueLabels(annotations) }),
    },
    spec: schedule
      ? {
          ...schedule.settings,
          ...(scheduleField && { type, [scheduleField]: encode(schedule.parameters) }),
        }
      : encode(spec),
  }
}

export function parseYAML(yamlObj: any, { clone = false } = {}) {
  let { kind, metadata, spec } = yamlObj

  if (!kind || !metadata || !spec) {
    throw new Error(translate('yamlImport.fields'))
  }

  let scheduleSpec = {}
  if (kind === 'Schedule') {
    const { type } = spec
    scheduleSpec = {
      concurrencyPolicy: scheduleDefaults.concurrencyPolicy,
      ..._.pick(spec, Object.keys(scheduleDefaults)),
    }
    kind = type
    const scheduleField = experimentDefinition(type)?.scheduleField
    if (!scheduleField) throw new Error(translate('yamlImport.schedule', { type }))
    spec = spec[scheduleField]
  }

  if (!spec) throw new Error(translate('yamlImport.spec'))

  const basicMetadata = {
    ...metadata,
    labels: objToArrBySep(metadata.labels ?? {}, ': '),
    annotations: objToArrBySep(metadata.annotations ?? {}, ': '),
  }

  if (kind === 'PhysicalMachineChaos') {
    if (clone) spec = _.omit(spec, 'uid')
    checkPhysicalMachineInput(
      spec,
      yamlObj.kind === 'Schedule',
      yamlObj.kind === 'Schedule' ? 'spec.physicalmachineChaos' : 'spec',
    )
    const decoded = decodePhysicalMachineSpec(spec)
    return {
      env: 'physic' as const,
      data: {
        kind,
        basic: { metadata: basicMetadata, spec: { ...decoded.scope, ...scheduleSpec } },
        spec: decoded.spec,
      },
    }
  }

  if (clone && kind === 'NetworkChaos') {
    checkNetemInput(spec, yamlObj.kind === 'Schedule' ? 'spec.networkChaos' : 'spec')
  }
  const { duration, ...decoded } = decodeKubernetesSpec(kind, spec)
  const hasSelector = experimentDefinition(kind)?.hasSelector ?? true
  const { selector, mode, value } = decoded
  const parameters = hasSelector ? _.omit(decoded, ['selector', 'mode', 'value']) : decoded
  if (hasSelector && !selector) {
    throw new Error(translate('yamlImport.missingSelector'))
  }

  return {
    env: 'k8s' as const,
    data: {
      kind,
      basic: {
        metadata: basicMetadata,
        spec: {
          ...(hasSelector && {
            selector: { ...basicData.spec.selector, ...selector },
            ...(mode && { mode }),
            value,
          }),
          duration: duration ?? '',
          ...scheduleSpec,
        },
      },
      spec: parameters,
    },
  }
}
