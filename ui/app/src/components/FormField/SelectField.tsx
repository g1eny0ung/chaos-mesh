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
import { Chip, ChipDelete, FormControl, FormHelperText, FormLabel, Select, Stack } from '@mui/joy'
import type { SelectProps } from '@mui/joy'
import type { SelectOption } from '@mui/joy/Select'
import { useController } from 'react-hook-form'

import { SpecLabel } from './SpecLabel'

export type SelectFieldProps<T = string> = Omit<
  SelectProps<any, boolean>,
  'color' | 'defaultValue' | 'multiple' | 'name' | 'renderValue' | 'value'
> & {
  name: string
  label?: React.ReactNode
  helperText?: React.ReactNode
  afterSelect?: React.ReactNode
  error?: boolean
  multiple?: boolean
  clearToNull?: boolean
  trim?: boolean
  defaultValue?: T
}

function SelectField<T>({
  name,
  label,
  helperText,
  afterSelect,
  error = false,
  multiple = false,
  clearToNull,
  trim,
  defaultValue,
  children,
  size = 'sm',
  sx,
  ...rest
}: SelectFieldProps<T>) {
  const { field, fieldState } = useController({ name })
  const message = fieldState.error?.message
  const invalid = error || !!message
  const selected = trim && typeof field.value === 'string' ? field.value.trim() : field.value
  const currentValue = selected ?? (multiple ? [] : (defaultValue ?? null))
  const removeValue = (value: unknown) => field.onChange((currentValue as unknown[]).filter((item) => item !== value))

  const select = (
    <Select
      slotProps={{
        button: { ref: field.ref, 'aria-invalid': invalid || undefined },
        listbox: {
          onKeyDown: (event) => {
            if (event.key === 'Escape') event.stopPropagation()
          },
        },
      }}
      {...rest}
      onChange={(event, value) => {
        field.onChange(clearToNull && value === '' ? null : value)
        rest.onChange?.(event, value)
      }}
      name={name}
      value={currentValue as any}
      multiple={multiple}
      size={size}
      sx={sx}
      onBlur={field.onBlur}
      renderValue={
        multiple
          ? (selected) => (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {(selected as SelectOption<any>[]).map((option) => (
                  <Chip
                    key={String(option.value)}
                    color="primary"
                    size="sm"
                    endDecorator={
                      <ChipDelete
                        onMouseDown={(event) => event.stopPropagation()}
                        onDelete={(event) => {
                          event.stopPropagation()
                          removeValue(option.value)
                        }}
                      />
                    }
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
            )
          : undefined
      }
    >
      {children}
    </Select>
  )

  return (
    <FormControl disabled={rest.disabled} error={invalid}>
      {label && (
        <FormLabel>
          <SpecLabel name={name}>{label}</SpecLabel>
        </FormLabel>
      )}
      {afterSelect ? (
        <Stack
          direction="row"
          useFlexGap
          sx={{
            gap: 1,
            alignItems: 'center',
            flexWrap: 'wrap',
            '& > .MuiSelect-root': { flex: '1 1 12rem', minWidth: 0 },
          }}
        >
          {select}
          {afterSelect}
        </Stack>
      ) : (
        select
      )}
      {(message || helperText) && (
        <FormHelperText role={message ? 'alert' : undefined}>{message || helperText}</FormHelperText>
      )}
    </FormControl>
  )
}

export default SelectField
