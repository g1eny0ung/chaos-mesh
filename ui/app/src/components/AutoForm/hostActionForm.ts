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
import { data } from '@/formik/PhysicalMachineChaos'
import type { FormikValues } from 'formik'
import { type AnyObjectSchema, array, number, object, string } from 'yup'

import { type AtomFormData, formToRecords } from './fields'

export function hostActionFields(action: string): AtomFormData[] {
  const definition = data.find((field) => field.label === action)

  return (definition?.children ?? []) as AtomFormData[]
}

export function hostActionInitialValues(action: string, saved?: FormikValues) {
  const fields = hostActionFields(action)
  const savedParams = saved?.[action]
  const initialFieldValues = savedParams
    ? Object.fromEntries(fields.map(({ field, label }) => [label, field === 'label' || field === 'numbers' ? [] : '']))
    : formToRecords(fields)

  return { action, [action]: { ...initialFieldValues, ...savedParams } }
}

export function hostActionSchema(action: string): AnyObjectSchema {
  const shape = Object.fromEntries(
    hostActionFields(action)
      .filter(({ field }) => field === 'numbers')
      .map(({ label }) => [label, array().of(number().integer().typeError('Enter a whole number.'))]),
  )

  if (action === 'file-rename') {
    return object({
      [action]: object({
        'source-file': string().required('Enter the source file.'),
        'dest-file': string().required('Enter the destination file.'),
      }),
    })
  }

  return object({ [action]: object(shape) })
}
