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
import { Autocomplete, Chip, ChipDelete, FormControl, FormHelperText, FormLabel } from '@mui/joy'
import type { AutocompleteProps } from '@mui/joy'
import { useController } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { T } from '@/components/T'

import { SpecLabel } from './SpecLabel'

export interface AutocompleteFieldProps extends Omit<
  AutocompleteProps<string, true, boolean, boolean>,
  'color' | 'error' | 'multiple' | 'onChange' | 'renderTags' | 'value'
> {
  name: string
  label?: React.ReactNode
  helperText?: React.ReactNode
  multiple?: true
  numeric?: boolean
}

const AutocompleteField: ReactFCWithChildren<AutocompleteFieldProps> = ({
  name,
  label,
  helperText,
  options,
  numeric,
  placeholder,
  disabled,
  size = 'sm',
  sx,
  ...props
}) => {
  const intl = useIntl()
  const { field, fieldState } = useController({ name })
  const message = fieldState.error?.message
  const value: string[] = numeric ? (field.value ?? []).map(String) : (field.value ?? [])

  return (
    <FormControl disabled={disabled} error={!!message}>
      {label && (
        <FormLabel>
          <SpecLabel name={name}>{label}</SpecLabel>
        </FormLabel>
      )}
      <Autocomplete
        clearText={intl.formatMessage({ id: 'common.clear' })}
        openText={intl.formatMessage({ id: 'common.open' })}
        closeText={intl.formatMessage({ id: 'common.close' })}
        loadingText={<T id="common.loading" />}
        {...props}
        name={name}
        slotProps={{ input: { ref: field.ref } }}
        multiple
        disabled={disabled}
        options={!disabled ? options : []}
        placeholder={value.length ? undefined : placeholder}
        noOptionsText={<T id="common.noOptions" />}
        value={value}
        size={size}
        sx={sx}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) field.onBlur()
        }}
        onChange={(_, next) =>
          field.onChange(numeric ? next.map((item) => (/^-?\d+$/.test(item.trim()) ? Number(item) : item)) : next)
        }
        renderTags={(selected, getTagProps) =>
          selected.map((item, index) => {
            const { key, onClick, ...tagProps } = getTagProps({ index })

            return (
              <Chip
                key={key}
                color="primary"
                size="sm"
                endDecorator={
                  <ChipDelete
                    {...tagProps}
                    aria-label={intl.formatMessage({ id: 'common.removeValue' }, { value: item })}
                    onDelete={onClick}
                    // Refocusing the input here would validate the previous field against stale values.
                    onClick={(event) => event.stopPropagation()}
                  />
                }
              >
                {item}
              </Chip>
            )
          })
        }
      />
      {(message || helperText) && (
        <FormHelperText role={message ? 'alert' : undefined}>{message || helperText}</FormHelperText>
      )}
    </FormControl>
  )
}

export default AutocompleteField
