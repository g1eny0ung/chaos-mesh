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
import { zodResolver } from '@hookform/resolvers/zod'
import { type DefaultValues, type FieldValues, type Resolver, useForm } from 'react-hook-form'
import type { z } from 'zod'

export function useZodForm<T extends FieldValues>(defaults: T, schema: z.ZodType<unknown, FieldValues>) {
  return useForm<T>({
    defaultValues: defaults as DefaultValues<T>,
    mode: 'onTouched',
    // Let the click finish before a blur error moves the submit button.
    delayError: 150,
    // Codecs own serialization. A schema may validate only the visible part of an imported resource.
    resolver: zodResolver(schema, undefined, { mode: 'sync', raw: true }) as Resolver<T>,
  })
}
