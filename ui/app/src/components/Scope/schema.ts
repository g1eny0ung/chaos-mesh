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
import { z } from 'zod'

import { issue } from '@/components/AutoForm/constraints'

import { type SelectorForm, selectorIssue } from '@/lib/selectorSpec'

const fields = z.object({
  selector: z.custom<SelectorForm>().optional(),
  address: z.unknown().optional(),
  mode: z.string().optional(),
  value: z.unknown().optional(),
})

export function scopeSchema(env: Env, workflowSelector?: SelectorForm, useHostSelector = true) {
  return fields.superRefine(({ selector, address, mode, value }, ctx) => {
    if (env === 'physic' && !useHostSelector) {
      if (
        !Array.isArray(address) ||
        !address.length ||
        address.some((item) => typeof item !== 'string' || !item.trim())
      )
        issue(ctx, 'address', 'validation.host')
    } else {
      const problem = selectorIssue(env, selector ?? {}, workflowSelector)
      if (problem) issue(ctx, 'selector.' + problem.key, 'newExperiment.scope.' + problem.message)
    }

    const fixed = mode === 'fixed'
    if (!fixed && mode !== 'fixed-percent' && mode !== 'random-max-percent') return
    const text = String(value ?? '').trim()
    if (!text) {
      issue(ctx, 'value', fixed ? 'validation.required' : 'validation.percentage')
    } else if (!/^\+?\d+$/.test(text) || Number(text) <= 0 || (!fixed && Number(text) > 100)) {
      issue(ctx, 'value', fixed ? 'validation.positive' : 'validation.percentRange')
    }
  })
}
