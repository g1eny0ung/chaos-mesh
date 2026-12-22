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
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { schema as scheduleSchema } from '@/components/Schedule/types'
import { scopeSchema } from '@/components/Scope/schema'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { isResourceName } from '@/lib/resourceMetadata'
import { isPositiveDuration, validDuration } from '@/lib/scheduleExpression'

import { message } from './constraints'
import { parseRequestHeaders } from './data'
import { hostActionSchema } from './hostActionForm'
import type { kubernetesActionForm } from './kubernetesActionForm'
import { kubernetesActionSchema } from './kubernetesValidation'

export function isInstant(kind: string, action?: string) {
  return kind === 'PodChaos' && (action === 'pod-kill' || action === 'container-kill')
}

function requiredText(id: string) {
  return z.string(message(id)).trim().min(1, message(id))
}

export const resourceNameSchema = requiredText('validation.name').refine(
  (value) => !value || isResourceName(value),
  message('yamlImport.name'),
)

function durationSchema(positive: boolean, requiredMessage?: string) {
  const duration = requiredMessage ? requiredText(requiredMessage) : z.string().trim()
  const valid = positive ? isPositiveDuration : validDuration
  const schema = duration.refine(
    (value) => !value || valid(value),
    message(positive ? 'validation.positiveDuration' : 'yamlImport.duration'),
  )
  return requiredMessage ? schema : schema.optional()
}

export function experimentDurationSchema(physical: boolean, required = false) {
  return durationSchema(physical, required ? 'validation.duration' : undefined)
}

export function workflowDeadlineSchema(kind: string, action?: string, inherited = false) {
  const timed = kind === 'Schedule' || (experimentDefinition(kind) && !isInstant(kind, action))
  return durationSchema(true, kind === 'Suspend' || (timed && !inherited) ? 'validation.deadline' : undefined)
}

function isHttpUrl(value: string) {
  if (!/^https?:\/\/\S+$/i.test(value)) {
    return false
  }

  try {
    return Boolean(new URL(value).hostname)
  } catch {
    return false
  }
}

function isStatusCodeOrRange(value: string) {
  const codes = value.split('-')

  return (
    codes.length <= 2 &&
    (codes.length === 1 || Number(codes[0]) <= Number(codes[1])) &&
    codes.every((code) => /^\+?\d+$/.test(code) && Number(code) > 0 && Number(code) < 1000)
  )
}

const positiveInteger = z
  .number(message('validation.integer'))
  .int(message('validation.integer'))
  .min(1, message('validation.positive'))

function optionalNumber(schema = positiveInteger) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional())
}

export const statusCheckSchema = z.object({
  http: z.object({
    url: requiredText('validation.url').refine((url) => !url || isHttpUrl(url), message('validation.urlFormat')),
    criteria: z.object({
      statusCode: requiredText('validation.statusCode').refine(
        (code) => !code || isStatusCodeOrRange(code),
        message('validation.statusRange'),
      ),
    }),
  }),
  duration: experimentDurationSchema(true),
  timeoutSeconds: optionalNumber(),
  intervalSeconds: optionalNumber(),
  failureThreshold: optionalNumber(),
  successThreshold: optionalNumber(),
  recordsHistoryLimit: optionalNumber(positiveInteger.max(1000, message('yamlImport.maximum', { limit: 1000 }))),
})

const maxNameLength = 253 - 'template-status-check-'.length
export const statusCheckTemplateSchema = z.object({
  name: resourceNameSchema.max(maxNameLength, message('statusCheckTemplates.maxName', { count: maxNameLength })),
})

export const statusCheckFormSchema = z.object({
  statusCheck: statusCheckSchema,
  requestHeaders: z
    .string()
    .refine((value) => !value || !!parseRequestHeaders(value), message('newWorkflow.node.invalidHeaders'))
    .optional(),
})

export function workflowSchema(
  kind: string,
  action: string | undefined,
  useHostSelector: boolean,
  initial: FieldValues | undefined,
  kubernetesForm: ReturnType<typeof kubernetesActionForm> | undefined,
) {
  // Imported experiments may omit their deadline until scheduling is toggled.
  const inherited = initial && !initial.deadline
  const info = {
    name: resourceNameSchema,
    duration: experimentDurationSchema(kind === 'PhysicalMachineChaos'),
  }
  const node = z.discriminatedUnion('scheduled', [
    z.object({
      ...info,
      scheduled: z.literal(false).optional(),
      deadline: workflowDeadlineSchema(kind, action, inherited && !initial.scheduled),
    }),
    z.object({
      ...info,
      scheduled: z.literal(true),
      deadline: workflowDeadlineSchema('Schedule', action, inherited && !!initial.scheduled),
      ...scheduleSchema,
      concurrencyPolicy: scheduleSchema.concurrencyPolicy.optional(),
    }),
  ])

  if (kind === 'StatusCheck') return node.and(statusCheckFormSchema)
  if (kind === 'PhysicalMachineChaos' && action) {
    return node.and(hostActionSchema(action)).and(scopeSchema('physic', undefined, useHostSelector))
  }

  if (!kubernetesForm) return node
  const parameters = kubernetesActionSchema(kubernetesForm, initial?.target?.selector)
  const experiment = node.and(parameters)
  return experimentDefinition(kind)?.hasSelector ? experiment.and(scopeSchema('k8s', initial?.selector)) : experiment
}
