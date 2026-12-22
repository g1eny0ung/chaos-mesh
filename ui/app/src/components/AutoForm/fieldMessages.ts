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
import type { IntlShape } from 'react-intl'

function fieldKey(kind: string, label: string) {
  if (kind === 'jvm-return' && label === 'value') return 'returnValue'
  return label.replace(/[-_]([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

export function fieldLabel(intl: IntlShape, label: string, kind: string, group = false) {
  if (kind === 'KernelChaos' && label === 'headers') return intl.formatMessage({ id: 'fault.field.kernelHeaders' })
  if (group) {
    if (intl.messages[`fault.action.${label}`]) return actionLabel(intl, label)
    if (label === 'rate') return intl.formatMessage({ id: 'fault.field.rateControl' })
    if (label === 'reorder') return intl.formatMessage({ id: 'fault.field.reordering' })
  }
  const common: Record<string, string> = {
    name: 'common.name',
    duration: 'common.duration',
    'ip-address': 'common.ip',
    type: 'table.type',
  }
  const id = common[label] ?? `fault.field.${fieldKey(kind, label)}`
  return intl.messages[id] ? intl.formatMessage({ id }) : label
}

export function actionLabel(intl: IntlShape, action: string) {
  const id = `fault.action.${action}`
  return intl.messages[id] ? intl.formatMessage({ id }) : action
}
