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
import { Box, Button, Card, Chip, ChipDelete, FormHelperText, Option, Typography } from '@mui/joy'
import { PlusIcon } from 'lucide-react'
import { Fragment, useEffect } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { AutocompleteField, LabelField, SelectField, SpecLabel, TextField } from '@/components/FormField'
import { T } from '@/components/T'

import { fieldLabel } from './fieldMessages'
import { type AtomFormData, choices, formRow } from './formData'

// RHF normally refreshes only the edited field, but these rules can report an error on a sibling.
const relatedFields: Record<string, string[]> = {
  StressChaos: ['stressors', 'stressngStressors'],
  NetworkChaos: ['direction', 'target', 'externalTargets', 'delay.reorder'],
  HTTPChaos: ['target', 'method', 'patch.body', 'replace.body', 'replace.bodyEncoding', 'tls'],
  JVMChaos: ['latency', 'exception', 'cpuCount', 'memType'],
  'network-bandwidth': ['network-bandwidth.peakrate', 'network-bandwidth.minburst'],
  'redis-cacheLimit': ['redis-cacheLimit.cacheSize', 'redis-cacheLimit.percent'],
  'kafka-io': ['kafka-io.nonReadable', 'kafka-io.nonWritable'],
  'jvm-mysql': ['jvm-mysql.latency', 'jvm-mysql.exception'],
  'jvm-stress': ['jvm-stress.cpu-count', 'jvm-stress.mem-type'],
}

export function RelatedFieldErrors({ kind }: { kind: string }) {
  const names = relatedFields[kind]
  const { getFieldState, trigger } = useFormContext()
  const values = useWatch({ name: names, disabled: !names })
  useEffect(() => {
    const invalid = names?.filter((name) => getFieldState(name).invalid)
    if (invalid?.length) void trigger(invalid)
  }, [getFieldState, names, trigger, values])
  return null
}

interface GeneratedFieldsProps {
  fields: AtomFormData[]
  kind: string
  parent?: string
}

export function GeneratedFields({ fields, kind, parent }: GeneratedFieldsProps) {
  const intl = useIntl()
  return fields.map(
    ({
      field,
      label,
      items,
      helperText: hint = '',
      children,
      multiple,
      required,
      multiline,
      serverDefault,
      freeSolo,
      trim,
    }) => {
      const displayLabel = fieldLabel(intl, label, kind, !!children)
      const name = parent ? `${parent}.${label}` : label
      const help =
        kind === 'StressChaos' && name === 'stressngStressors' ? intl.formatMessage({ id: 'fault.stressngHint' }) : hint
      const helperText =
        serverDefault === undefined
          ? help
          : `${help} ${intl.formatMessage({ id: 'fault.serverDefault' }, { value: String(serverDefault) })}`
      const control = {
        name,
        label: displayLabel,
        placeholder: required ? undefined : intl.formatMessage({ id: 'common.optional' }),
        helperText,
      }
      switch (field) {
        case 'text':
        case 'number':
          return (
            <TextField
              key={name}
              {...control}
              type={field === 'number' ? 'number' : undefined}
              multiline={multiline}
              rows={6}
              clearToNull
            />
          )
        case 'select':
          return (
            <SelectField key={name} {...control} clearToNull trim={trim}>
              {/* Clearing the optional HTTP body patch must also clear its required type. */}
              {(!required || name === 'patch.body.type') && (
                <Option value="">
                  <T id="common.optional" />
                </Option>
              )}
              {items!.map((item) => {
                const { value, label } = typeof item === 'object' ? item : { value: item, label: String(item) }
                return (
                  <Option key={String(value)} value={value}>
                    {label}
                  </Option>
                )
              })}
            </SelectField>
          )
        case 'label':
        case 'numbers':
          return items ? (
            <AutocompleteField
              key={name}
              {...control}
              options={choices(items).map(String)}
              freeSolo={freeSolo}
              numeric={field === 'numbers'}
            />
          ) : (
            <LabelField key={name} {...control} numeric={field === 'numbers'} getOptionLabel={String} />
          )
        case 'ref':
          return (
            <Card component="fieldset" key={name} sx={{ m: 0, p: 1.5, minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography component="legend" level="title-sm" sx={{ float: 'left', p: 0 }}>
                <SpecLabel name={name}>{displayLabel}</SpecLabel>
              </Typography>
              {helperText && <FormHelperText>{helperText}</FormHelperText>}
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  '& > *': { minWidth: 0, flex: multiple ? '1 1 100%' : '1 1 11rem' },
                  '& > fieldset': { flexBasis: '100%' },
                  '& > :has(textarea)': { flexBasis: '100%' },
                }}
              >
                {multiple ? (
                  <RepeatedFields name={name} label={displayLabel} kind={kind} childrenFields={children!} />
                ) : (
                  <GeneratedFields fields={children!} kind={kind} parent={name} />
                )}
              </Box>
            </Card>
          )
      }
    },
  )
}

function RepeatedFields({
  name,
  label,
  kind,
  childrenFields,
}: {
  name: string
  label: string
  kind: string
  childrenFields: AtomFormData[]
}) {
  const intl = useIntl()
  const { fields, append, remove } = useFieldArray({ name })
  return (
    <>
      {fields.map((entry, index) => (
        <Fragment key={entry.id}>
          <Box>
            <Chip
              color="primary"
              size="sm"
              endDecorator={
                <ChipDelete
                  type="button"
                  aria-label={intl.formatMessage({ id: 'common.deleteItem' }, { label, index: index + 1 })}
                  onDelete={() => remove(index)}
                />
              }
            >
              <T id="common.item" values={{ index: index + 1 }} />
            </Chip>
          </Box>
          <GeneratedFields fields={childrenFields} kind={kind} parent={`${name}.${index}`} />
        </Fragment>
      ))}
      <Box>
        <Button
          type="button"
          size="sm"
          variant="soft"
          startDecorator={<PlusIcon />}
          onClick={() => append(formRow(childrenFields))}
        >
          <T id="common.addItem" values={{ label }} />
        </Button>
      </Box>
    </>
  )
}
