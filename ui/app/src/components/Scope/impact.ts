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
import { postCommonPhysicalmachines, postCommonPods } from '@/openapi'
import type { Env } from '@/zustand/experiment'
import { useQuery } from '@tanstack/react-query'

import type { SelectorSpec } from '@/lib/selectorSpec'

export function useTargets(env: Env, spec: SelectorSpec, enabled: boolean) {
  return useQuery({
    queryKey: ['selector-targets', env, spec],
    queryFn: async ({ signal }) =>
      env === 'k8s' ? postCommonPods(spec, signal) : postCommonPhysicalmachines(spec, signal),
    enabled,
    retry: false,
  })
}

// Match pkg/selector/generic/mode.go. Random mode can select anywhere from zero to this upper bound.
export function estimateSelection(count: number, mode: string, value?: string | number): number | undefined {
  if (mode === 'all') return count
  if (mode === 'one') return Math.min(count, 1)

  const text = String(value ?? '').trim()
  const amount = Number(text)
  if (!/^\+?\d+$/.test(text) || !Number.isSafeInteger(amount) || amount <= 0) return
  if (mode === 'fixed') return Math.min(count, amount)
  if ((mode === 'fixed-percent' || mode === 'random-max-percent') && amount <= 100) {
    return Math.ceil((count * amount) / 100)
  }
}
