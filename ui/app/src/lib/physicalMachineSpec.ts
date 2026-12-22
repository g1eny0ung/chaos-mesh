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
import experiments from '@/chaosForms/experiments'
import { translate } from '@/i18n/messages'
import type { V1alpha1PhysicalMachineChaosSpec } from '@/openapi/index.schemas'
import _ from 'lodash'

import { type SelectorForm, decodeSelector, encodeSelector } from './selectorSpec'

type HostSpec = V1alpha1PhysicalMachineChaosSpec & { uid?: string }
type FormScope = Pick<HostSpec, 'mode' | 'value' | 'duration' | 'remoteCluster' | 'uid' | 'address'> & {
  selector?: SelectorForm
}

export function usesPhysicalMachineSelector(scope: Pick<FormScope, 'address' | 'selector'>, preference: boolean) {
  if (scope.address?.length) return false
  return Object.values(scope.selector ?? {}).some((field) => !_.isEmpty(field)) || preference
}

export function checkPhysicalMachineInput(spec: HostSpec, isTemplate: boolean, path: string) {
  if (isTemplate && spec.uid !== undefined) throw new Error(`${path}.uid: ${translate('validation.scheduleUID')}`)
  const memory = spec['stress-mem']
  if (spec.action === 'stress-mem' && memory && 'options' in memory) {
    const { options } = memory
    if (Array.isArray(options) ? options.length > 0 : options != null)
      throw new Error(`${path}.stress-mem.options: ${translate('validation.memoryOptions')}`)
  }
  if (spec.duration === '') throw new Error(`${path}.duration: ${translate('validation.emptyField')}`)
}

export function decodePhysicalMachineSpec(spec: HostSpec) {
  const { action, address, selector, duration, mode, remoteCluster, uid } = spec
  if (!action) throw new Error(translate('yamlImport.hostAction'))

  const params = { ...(spec[action as keyof HostSpec] as Record<string, unknown>) }
  let value = spec.value == null ? undefined : String(spec.value)
  // Earlier Dashboard versions placed the target count inside the action parameters.
  if (
    value === undefined &&
    ['fixed', 'fixed-percent', 'random-max-percent'].includes(mode ?? '') &&
    experiments.PhysicalMachineChaos.actions.some((knownAction) => knownAction === action) &&
    action !== 'jvm-return' &&
    (typeof params.value === 'string' || typeof params.value === 'number')
  ) {
    value = String(params.value)
    delete params.value
  }
  const scope: FormScope = {
    mode: mode ?? 'one',
    value,
    duration,
    remoteCluster,
    uid,
    address,
    ...(selector && { selector: decodeSelector('physic', selector) }),
  }
  return { scope, spec: { action, [action]: params } }
}

export function encodePhysicalMachineSpec(form: Record<string, any>, preferSelector = !!form.selector): HostSpec {
  const { action, address, selector, mode, value, duration, uid, remoteCluster } = form
  const hasValue = (value: unknown) => value != null && value !== '' && !(Array.isArray(value) && !value.length)
  // A cleared form field is null. An explicit empty string from YAML is data.
  const params = _.pickBy(form[action], (v) => v != null && !(Array.isArray(v) && !v.length))

  return {
    ..._.pickBy(
      { duration, uid, remoteCluster, mode, value: value == null ? undefined : String(value).trim() },
      hasValue,
    ),
    ...(usesPhysicalMachineSelector(form, preferSelector)
      ? { selector: encodeSelector('physic', selector) }
      : { address: address?.map((entry: string) => entry.trim()) }),
    ...(action && { action, [action]: params }),
  }
}
