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
 */
import type { FieldValues } from 'react-hook-form'

export interface AtomFormData {
  field: 'text' | 'number' | 'select' | 'label' | 'numbers' | 'ref'
  label: string

  value?: string | number | boolean | (string | number)[]
  items?: (string | number | boolean | { value: string; label: string })[]
  serverDefault?: string | number | boolean
  freeSolo?: boolean
  trim?: boolean
  allowWhitespace?: boolean
  multiline?: boolean
  required?: boolean
  minimum?: number
  maximum?: number
  minLength?: number
  maxLength?: number
  pattern?: string
  format?: string
  children?: AtomFormData[]
  multiple?: boolean
  helperText?: string
  when?: string[]
}

export function formToRecords(fields: AtomFormData[], presets = true, saved?: FieldValues): FieldValues {
  const values = { ...saved }
  for (const { label, multiple, children, value } of fields) {
    if (children) {
      values[label] = multiple
        ? (values[label] ?? []).map((row: FieldValues) => formRow(children, row))
        : formToRecords(children, presets, values[label])
    } else if (values[label] === undefined) {
      if (Array.isArray(value)) values[label] = []
      else if ((presets || label === 'bodyEncoding') && value !== '') values[label] = value
    }
  }
  return values
}

export function formRow(fields: AtomFormData[], saved?: FieldValues) {
  // Missing fields would inherit RHF defaults from the previous row at this index.
  const row = formToRecords(fields, !saved, saved)
  for (const { label } of fields) row[label] ??= null
  return row
}

export function choices(items: NonNullable<AtomFormData['items']>) {
  return items.map((item) => (typeof item === 'object' ? item.value : item))
}
