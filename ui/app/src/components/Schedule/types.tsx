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
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { message } from '@/components/AutoForm/constraints'

import { parseSchedule } from '@/lib/cron'

export interface ScheduleSpecific {
  schedule: string
  historyLimit?: number
  concurrencyPolicy?: 'Forbid' | 'Allow'
  startingDeadlineSeconds?: number
}

// Schedule and Workflow share a flat form. Cleared numeric inputs arrive as empty strings.
export function splitSchedule(values: FieldValues) {
  const { schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds, ...parameters } = values
  const settings: ScheduleSpecific = {
    schedule: schedule?.trim() ?? '',
    ...(typeof historyLimit === 'number' && { historyLimit }),
    ...(concurrencyPolicy && { concurrencyPolicy }),
    ...(typeof startingDeadlineSeconds === 'number' && { startingDeadlineSeconds }),
  }
  return { settings, parameters }
}

export const data: ScheduleSpecific = {
  schedule: '',
  historyLimit: 1,
  concurrencyPolicy: 'Forbid',
  startingDeadlineSeconds: undefined,
}

export function optionalNumber(schema: z.ZodNumber) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional())
}

const numeric = z.number(message('validation.number'))

export const schema = {
  schedule: z.string(message('validation.schedule')).superRefine((value, ctx) => {
    const { error } = parseSchedule(value)
    if (error) ctx.addIssue({ code: 'custom', message: error })
  }),
  historyLimit: optionalNumber(
    numeric.refine(Number.isInteger, message('validation.integer')).min(1, message('validation.history')),
  ),
  concurrencyPolicy: z.enum(['Forbid', 'Allow'], message('validation.policy')),
  startingDeadlineSeconds: optionalNumber(
    numeric.refine(Number.isInteger, message('validation.start')).min(1, message('validation.start')),
  ).nullable(),
}
