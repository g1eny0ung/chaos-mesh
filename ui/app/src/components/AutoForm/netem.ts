/*
 * Copyright 2026 Chaos Mesh Authors.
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
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { generatedSchema, issue } from './constraints'
import type { AtomFormData } from './formData'

export const netemGroups = ['delay', 'loss', 'duplicate', 'corrupt', 'rate']

function validRate(value: string) {
  const match = /^(\d+)\s*(?:[kmgt]?bit|[kmgt]?bps)$/i.exec(value.trim())
  return !!match && BigInt(match[1]) <= 18446744073709551615n
}

export function netemSchema(groups: AtomFormData[]) {
  const shape = Object.fromEntries(groups.map(({ label, children }) => [label, generatedSchema(children!).optional()]))
  return z.object(shape).superRefine((values: FieldValues, ctx) => {
    if (!netemGroups.some((key) => values[key])) issue(ctx, 'action', 'validation.netemRequired')
    if (values.rate?.rate && !validRate(values.rate.rate)) issue(ctx, 'rate.rate', 'validation.netemRate')
    validateNetworkEffects(values, ctx)
  })
}

export function validateNetworkEffects(values: FieldValues, ctx: z.RefinementCtx) {
  // The daemon receives gap as a uint32 for both delay and netem.
  const gap = values.delay?.reorder?.gap
  if (gap < 0) issue(ctx, 'delay.reorder.gap', 'yamlImport.minimum', { limit: 0 })
  if (gap > 4294967295) issue(ctx, 'delay.reorder.gap', 'yamlImport.maximum', { limit: 4294967295 })

  for (const key of ['delay', 'loss', 'duplicate', 'corrupt', 'delay.reorder']) {
    const group = key === 'delay.reorder' ? values.delay?.reorder : values[key]
    if (!group) continue
    const main = key === 'delay.reorder' ? 'reorder' : key
    for (const name of main === 'delay' ? ['correlation'] : [main, 'correlation']) {
      const v = group[name]
      if (v && (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v) || Number(v) > 100))
        issue(ctx, `${key}.${name}`, 'validation.networkCorrelation')
    }
  }
}

export function checkNetemInput(spec: FieldValues, path: string) {
  const { action } = spec
  if (netemGroups.includes(action) && netemGroups.some((key) => key !== action && Object.hasOwn(spec, key))) {
    throw new Error(`${path}.action: ${translate('yamlImport.useNetem')}`)
  }
  if (action !== 'netem') return
  if (spec.bandwidth) throw new Error(`${path}.bandwidth: ${translate('yamlImport.unsupported')}`)
  // The API defaults partitionBehavior to drop for every NetworkChaos action.
  if (spec.partitionBehavior !== undefined && spec.partitionBehavior !== 'drop') {
    throw new Error(`${path}.partitionBehavior: ${translate('yamlImport.unsupported')}`)
  }
}
