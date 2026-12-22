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
 */
import type { IntlShape } from 'react-intl'

export function secondsLabel(intl: IntlShape, id: string) {
  return intl.formatMessage({ id: 'resourceOverview.inSeconds' }, { label: intl.formatMessage({ id }) })
}

export function displayValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(', ') || undefined
  if (value && typeof value === 'object') {
    return (
      Object.entries(value)
        .flatMap(([key, item]) => {
          const text = displayValue(item)
          return text || item === '' ? [`${key}=${text ?? ''}`] : []
        })
        .join(' · ') || undefined
    )
  }
  if (value !== undefined && value !== null && value !== '') return String(value)
}
