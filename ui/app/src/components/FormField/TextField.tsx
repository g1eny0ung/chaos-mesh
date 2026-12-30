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
import { FormControl, FormHelperText, FormLabel, Input, Textarea } from '@mui/joy'
import type { InputProps } from '@mui/joy'
import type { WheelEvent } from 'react'
import { useController } from 'react-hook-form'

import { SpecLabel } from './SpecLabel'

type TextFieldProps = Pick<InputProps, 'disabled' | 'endDecorator' | 'placeholder' | 'size' | 'sx'> & {
  label?: React.ReactNode
  helperText?: React.ReactNode
  multiline?: boolean
  rows?: number
  type?: 'number'
  inputProps?: Pick<
    React.InputHTMLAttributes<HTMLInputElement>,
    'required' | 'readOnly' | 'inputMode' | 'autoCapitalize' | 'autoCorrect' | 'spellCheck'
  >
  name: string
  clearToNull?: boolean
}

const preventScrollChangingNumberInput = (event: WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

export default function TextField({
  label,
  helperText,
  multiline = false,
  rows,
  inputProps,
  size = 'sm',
  name,
  clearToNull,
  type,
  ...rest
}: TextFieldProps) {
  const {
    field: { ref, ...field },
    fieldState,
  } = useController({ name })
  const message = fieldState.error?.message
  const invalid = !!message
  const nativeProps = { ref, 'aria-invalid': invalid || undefined, ...inputProps }

  return (
    <FormControl disabled={rest.disabled} error={invalid}>
      {label && (
        <FormLabel>
          <SpecLabel name={name}>{label}</SpecLabel>
        </FormLabel>
      )}
      {multiline ? (
        <Textarea
          {...rest}
          {...field}
          value={field.value ?? ''}
          onChange={(e) => field.onChange(clearToNull && !e.target.value ? null : e.target.value)}
          minRows={rows}
          maxRows={rows}
          size={size}
          slotProps={{ textarea: nativeProps }}
        />
      ) : (
        <Input
          type={type}
          {...rest}
          {...field}
          onChange={(event) => {
            const { value, valueAsNumber } = event.target
            field.onChange(!value && clearToNull ? null : type === 'number' && value !== '' ? valueAsNumber : value)
          }}
          value={field.value ?? ''}
          size={size}
          slotProps={{
            input: {
              // Zod checks for integers. Native validation catches incomplete numbers like "1e".
              step: type === 'number' ? 'any' : undefined,
              ...nativeProps,
              onWheel: type === 'number' ? preventScrollChangingNumberInput : undefined,
            },
          }}
        />
      )}
      {(message || helperText) && (
        <FormHelperText role={message ? 'alert' : undefined}>{message || helperText}</FormHelperText>
      )}
    </FormControl>
  )
}
