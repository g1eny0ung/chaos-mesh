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
import AddIcon from '@mui/icons-material/Add'
import { Box, Button, Chip, ChipDelete, Divider, FormHelperText, Option, Stack, Typography } from '@mui/joy'
import { type FormikProps, type FormikValues, getIn } from 'formik'
import { Fragment } from 'react'

import { AutocompleteField, LabelField, SelectField, TextField, TextTextField } from '@/components/FormField'

export interface AtomFormData {
  field:
    | 'text'
    | 'textarea'
    | 'number'
    | 'select'
    | 'label'
    | 'autocomplete'
    | 'numbers'
    | 'text-text'
    | 'text-label'
    | 'ref'
  label: string
  displayLabel?: string
  inputProps?: React.ComponentProps<typeof TextField>['inputProps']
  value?: string | number | boolean | (string | number)[]
  items?: any[]
  children?: AtomFormData[]
  multiple?: boolean
  helperText?: string
  when?: string
}

export function formToRecords(form: AtomFormData[]) {
  return form.reduce((acc, d) => {
    if (d.field === 'ref') {
      acc[d.label] = d.multiple ? [] : formToRecords(d.children!)
    } else {
      acc[d.label] = d.value
    }

    return acc
  }, {} as FormikValues)
}
export const renderForm = (
  form: AtomFormData[],
  props: FormikProps<FormikValues>,
  parent?: string,
  index?: number,
): any[] => {
  const { values, errors, touched, setFieldValue } = props

  return form.map(
    ({ field, label, displayLabel = label, value, items, inputProps, helperText, children, multiple }) => {
      let _label = label
      if (parent) {
        if (index !== undefined) {
          _label = `${parent}[${index}].${label}`
        } else {
          _label = `${parent}.${label}`
        }
      }

      const error = getIn(errors, _label)
      const errorAndTouch = error && getIn(touched, _label)

      switch (field) {
        case 'text':
        case 'textarea':
        case 'number':
          return (
            <TextField
              key={_label}
              name={_label}
              label={displayLabel}
              type={field === 'number' ? 'number' : undefined}
              multiline={field === 'textarea'}
              rows={field === 'textarea' ? 6 : undefined}
              helperText={errorAndTouch ? error : helperText}
              error={errorAndTouch}
              inputProps={inputProps}
            />
          )
        case 'select':
          return (
            <SelectField
              key={_label}
              name={_label}
              label={displayLabel}
              defaultValue={value}
              helperText={errorAndTouch ? error : helperText}
              error={errorAndTouch}
            >
              {items!.map((item) => {
                const option = item && typeof item === 'object' ? item : { label: String(item), value: item }
                return (
                  <Option key={option.label} value={option.value}>
                    {option.label}
                  </Option>
                )
              })}
            </SelectField>
          )
        case 'label':
          return (
            <LabelField
              key={_label}
              name={_label}
              label={displayLabel}
              helperText={errorAndTouch ? error : helperText}
              error={errorAndTouch}
              getOptionLabel={String}
            />
          )
        case 'numbers':
        case 'autocomplete':
          return (
            <AutocompleteField
              freeSolo={field === 'numbers'}
              multiple
              key={_label}
              name={_label}
              label={displayLabel}
              helperText={errorAndTouch ? error : helperText}
              error={errorAndTouch}
              getOptionLabel={String}
              options={items ?? []}
            />
          )
        case 'text-text':
        case 'text-label':
          return (
            <TextTextField
              key={_label}
              name={_label}
              label={label}
              helperText={helperText}
              valueLabeled={field === 'text-label'}
            />
          )
        case 'ref': {
          const value = getIn(values, _label)
          const entries: unknown[] = Array.isArray(value) ? value : []

          return (
            <Box component="fieldset" key={_label} sx={{ border: 0, m: 0, minWidth: 0, p: 0 }}>
              <Typography component="legend" level="title-sm" sx={{ mb: 1 }}>
                {displayLabel}
              </Typography>
              {helperText && <FormHelperText>{helperText}</FormHelperText>}
              <Stack direction="row" spacing={1.5}>
                <Divider orientation="vertical" />
                <Stack spacing={1.5}>
                  {multiple
                    ? entries.map((_, index) => (
                        <Fragment key={index}>
                          <Box>
                            <Chip
                              color="primary"
                              size="sm"
                              endDecorator={
                                <ChipDelete
                                  type="button"
                                  aria-label={`Delete ${displayLabel} item ${index + 1}`}
                                  onDelete={() => {
                                    setFieldValue(
                                      _label,
                                      entries.filter((_, i) => i !== index),
                                    )
                                  }}
                                />
                              }
                            >
                              {`Item ${index + 1}`}
                            </Chip>
                          </Box>
                          {renderForm(children!, props, _label, index)}
                        </Fragment>
                      ))
                    : renderForm(children!, props, _label)}
                  {multiple && (
                    <Box>
                      <Button
                        type="button"
                        size="sm"
                        variant="soft"
                        startDecorator={<AddIcon sx={{ fontSize: 16 }} />}
                        onClick={() => {
                          setFieldValue(_label, [...entries, formToRecords(children!)])
                        }}
                      >{`Add ${displayLabel} Item`}</Button>
                    </Box>
                  )}
                </Stack>
              </Stack>
            </Box>
          )
        }
      }
    },
  )
}
