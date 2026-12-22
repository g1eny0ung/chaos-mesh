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
import { type ComponentPropsWithoutRef, useEffect } from 'react'
import { type FieldValues, FormProvider, type SubmitHandler, type UseFormReturn, useWatch } from 'react-hook-form'

type FormProps<T extends FieldValues> = Omit<ComponentPropsWithoutRef<'form'>, 'onSubmit'> & {
  methods: UseFormReturn<T>
  onSubmit: SubmitHandler<T>
}

export function Form<T extends FieldValues>({ methods, onSubmit, ...props }: FormProps<T>) {
  return (
    <FormProvider {...methods}>
      <form
        {...props}
        onSubmit={(event) => {
          // Dialogs use portals and may be opened from another form.
          event.stopPropagation()
          void methods.handleSubmit(onSubmit)(event)
        }}
      />
    </FormProvider>
  )
}

// Only this subscriber needs every value for the live YAML preview.
export function FormDraft<T extends FieldValues>({ onChange }: { onChange: (values: T) => void }) {
  const values = useWatch<T>()
  useEffect(() => {
    onChange(values as T)
  }, [onChange, values])
  return null
}
