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

export type TextFieldProps = Omit<InputProps, 'color' | 'error' | 'fullWidth' | 'slotProps'> & {
  label?: React.ReactNode
  helperText?: React.ReactNode
  multiline?: boolean
  rows?: number
  inputProps?: Record<string, unknown> &
    (React.InputHTMLAttributes<HTMLInputElement> | React.TextareaHTMLAttributes<HTMLTextAreaElement>)
  name: string
  clearToNull?: boolean
}

const preventScrollChangingNumberInput = (event: WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur()
}

const TextField: ReactFCWithChildren<TextFieldProps> = ({
  label,
  helperText,
  multiline = false,
  rows,
  inputProps,
  size = 'sm',
  name,
  clearToNull,
  ...rest
}) => {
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
          {...(rest as any)}
          {...(field as any)}
          value={field.value ?? ''}
          onChange={(e) => field.onChange(clearToNull && !e.target.value ? null : e.target.value)}
          minRows={rows}
          maxRows={rows}
          size={size}
          slotProps={{ textarea: nativeProps as any }}
        />
      ) : (
        <Input
          {...rest}
          {...field}
          onChange={(event) => {
            const { value, valueAsNumber } = event.target
            field.onChange(
              !value && clearToNull ? null : rest.type === 'number' && value !== '' ? valueAsNumber : value,
            )
          }}
          value={field.value ?? ''}
          size={size}
          slotProps={{
            input: {
              // Zod checks for integers. Native validation catches incomplete numbers like "1e".
              step: rest.type === 'number' ? 'any' : undefined,
              ...nativeProps,
              onWheel:
                rest.type === 'number'
                  ? preventScrollChangingNumberInput
                  : (inputProps as React.InputHTMLAttributes<HTMLInputElement> | undefined)?.onWheel,
            } as any,
          }}
        />
      )}
      {(message || helperText) && (
        <FormHelperText role={message ? 'alert' : undefined}>{message || helperText}</FormHelperText>
      )}
    </FormControl>
  )
}

export default TextField
