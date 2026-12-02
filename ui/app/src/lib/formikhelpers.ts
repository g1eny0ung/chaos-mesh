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
import type { Env } from '@/zustand/experiment'
import _ from 'lodash'

import basicData from '@/components/NewExperimentNext/data/basic'
import { ScheduleSpecific } from '@/components/Schedule/types'

import { experimentDefinition } from './experimentCatalog'
import { decodeKubernetesSpec, encodeKubernetesSpec } from './kubernetesSpec'
import { decodePhysicalMachineSpec, encodePhysicalMachineSpec } from './physicalMachineSpec'
import { parseKeyValueLabels } from './selectorSpec'

export interface ExperimentFormValues {
  metadata: { name: string; namespace?: string; labels?: string[]; annotations?: string[] }
  spec: Record<string, any>
}

export function parseSubmit(
  env: Env,
  kind: string,
  e: ExperimentFormValues,
  options: { useNewPhysicalMachine: boolean; inSchedule?: boolean },
) {
  const type = env === 'physic' ? 'PhysicalMachineChaos' : kind
  const scheduleField = experimentDefinition(type)?.scheduleField
  if (options.inSchedule && type && !scheduleField) throw new Error(`Schedule does not support ${type}.`)
  const { metadata, spec } = e
  const { labels, annotations, ...resourceMetadata } = metadata
  const encode = (values: Record<string, any>) =>
    env === 'physic'
      ? encodePhysicalMachineSpec(values, options.useNewPhysicalMachine)
      : encodeKubernetesSpec(type, values)

  const { schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds, ...parameters } =
    spec as unknown as ScheduleSpecific

  return {
    apiVersion: 'chaos-mesh.org/v1alpha1',
    ...(type && { kind: options.inSchedule ? 'Schedule' : type }),
    metadata: {
      ...resourceMetadata,
      namespace: metadata.namespace || (env === 'k8s' ? spec.selector?.namespaces?.[0] : undefined) || 'default',
      ...(labels?.length && { labels: parseKeyValueLabels(labels) }),
      ...(annotations?.length && { annotations: parseKeyValueLabels(annotations) }),
    },
    spec: options.inSchedule
      ? {
          schedule,
          historyLimit,
          concurrencyPolicy,
          startingDeadlineSeconds,
          ...(scheduleField && { type, [scheduleField]: encode(parameters) }),
        }
      : encode(spec),
  }
}

function selectorsToArr(selectors: object) {
  return Object.entries(selectors).map(([key, val]) => `${key}: ${val}`)
}

export function parseYAML(yamlObj: any) {
  let { kind, metadata, spec } = yamlObj

  if (!kind || !metadata || !spec) {
    throw new Error('Fail to parse the YAML file. Please check the kind, metadata, and spec fields.')
  }

  let scheduleSpec = {}
  if (kind === 'Schedule') {
    const { schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds, type } = spec
    scheduleSpec = _.omitBy({ schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds }, _.isUndefined)
    kind = type
    const scheduleField = experimentDefinition(type)?.scheduleField
    if (!scheduleField) throw new Error(`Schedule does not support ${type}.`)
    spec = spec[scheduleField]
  }

  if (!spec) throw new Error('The resource definition is missing its experiment spec.')

  const basicMetadata = {
    ...metadata,
    labels: metadata.labels ? selectorsToArr(metadata.labels) : [],
    annotations: metadata.annotations ? selectorsToArr(metadata.annotations) : [],
  }

  if (kind === 'PhysicalMachineChaos') {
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

  const { duration, ...decoded } = decodeKubernetesSpec(kind, spec)
  const hasSelector = experimentDefinition(kind)?.hasSelector ?? true
  const { selector, mode, value } = decoded
  const parameters = hasSelector ? _.omit(decoded, ['selector', 'mode', 'value']) : decoded
  if (hasSelector && !selector) {
    throw new Error('The required spec.selector field is missing.')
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

function validate(defaultI18n: string, i18n?: string) {
  return function (value: string) {
    let error

    if (value === '') {
      error = i18n ?? defaultI18n
    }

    return error
  }
}
export const validateName = (i18n?: string) => validate('The name is required', i18n)
export const validateDuration = (i18n?: string) => validate('The duration is required', i18n)
export const validateSchedule = (i18n?: string) => validate('The schedule is required', i18n)
export const validateDeadline = (i18n?: string) => validate('The deadline is required', i18n)
export const validateImage = (i18n?: string) => validate('The image is required', i18n)
