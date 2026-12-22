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
import { translate } from '@/i18n/messages'
import { z } from 'zod'

import { type AtomFormData, choices } from './formData'

export const message = (id: string, values?: Record<string, string | number>) => ({
  error: () => translate(id, values),
})
const required = message('validation.required')
const integer = z
  .number({ error: ({ input }) => translate(input === undefined ? 'validation.required' : 'validation.integer') })
  .int(message('validation.integer'))

export function issue(ctx: z.RefinementCtx, field: string, id: string, values?: Record<string, string | number>) {
  ctx.addIssue({ code: 'custom', path: field.split('.'), message: translate(id, values) })
}

function hasInput(value: unknown): boolean {
  if (value == null) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.values(value).some(hasInput)
  return true
}

function fieldSchema(field: AtomFormData): z.ZodType {
  if (field.children) {
    const child = generatedSchema(field.children)
    if (field.multiple) return field.required ? z.array(child, required).min(1, required) : z.array(child).optional()
    // Optional groups such as TLS only require their children once configured.
    return field.required ? child : z.preprocess((value) => (hasInput(value) ? value : undefined), child.optional())
  }

  let schema: z.ZodType
  const items = field.items && !field.freeSolo && choices(field.items)
  if (items) {
    schema = z.literal(items, message('yamlImport.oneOf', { choices: items.join(', ') }))
  } else if (field.field === 'number' || field.field === 'numbers') {
    let numeric = integer
    if (field.format === 'int32')
      numeric = numeric.min(-2147483648, message('yamlImport.int32')).max(2147483647, message('yamlImport.int32'))
    if (field.minimum !== undefined)
      numeric = numeric.min(field.minimum, message('yamlImport.minimum', { limit: field.minimum }))
    if (field.maximum !== undefined)
      numeric = numeric.max(field.maximum, message('yamlImport.maximum', { limit: field.maximum }))
    schema = numeric
  } else {
    let text = z.string(required)
    if (field.required)
      text = field.allowWhitespace ? text.min(1, required) : text.refine((value) => !!value.trim(), required)
    if (field.minLength !== undefined) text = text.min(field.minLength, message('validation.emptyField'))
    if (field.maxLength !== undefined) text = text.max(field.maxLength, message('yamlImport.format'))
    if (field.pattern) text = text.regex(new RegExp(field.pattern), message('yamlImport.format'))
    schema = text
  }
  if (field.field === 'label' || field.field === 'numbers') {
    // A chip editor displays one error for the whole list.
    const listSchema = z.array(z.unknown(), required).superRefine((list, ctx) => {
      if (field.required && !list.length) ctx.addIssue({ code: 'custom', message: translate('validation.required') })
      for (const item of list) {
        const result = schema.safeParse(item)
        if (!result.success) {
          ctx.addIssue({ code: 'custom', message: result.error.issues[0].message })
          break
        }
      }
    })
    return field.required ? listSchema : listSchema.optional()
  }
  return z.preprocess(
    (raw) => {
      const value = field.trim && typeof raw === 'string' ? raw.trim() : raw
      return value == null || (field.field === 'select' && value === '') ? undefined : value
    },
    field.required ? schema : schema.optional(),
  )
}

export function generatedSchema(fields: AtomFormData[]) {
  return z.object(Object.fromEntries(fields.map((field) => [field.label, fieldSchema(field)])))
}
