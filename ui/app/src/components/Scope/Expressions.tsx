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
import { V1LabelSelectorOperator, type V1LabelSelectorRequirement } from '@/openapi/index.schemas'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { Button, FormControl, FormHelperText, FormLabel, IconButton, Option, Select, Stack } from '@mui/joy'
import { FieldArray, getIn, useFormikContext } from 'formik'
import { useIntl } from 'react-intl'

import { AutocompleteField, TextField } from '@/components/FormField'
import { T } from '@/components/T'

import { takesExpressionValues } from '@/lib/selectorSpec'

export default function Expressions({ name, error }: { name: string; error?: string }) {
  const { values, setFieldValue, setFieldTouched } = useFormikContext()
  const rows: V1LabelSelectorRequirement[] = getIn(values, name) ?? []
  const intl = useIntl()

  return (
    <FieldArray name={name}>
      {({ push, remove }) => (
        <Stack spacing={1} sx={{ container: 'expressions / inline-size' }}>
          <FormLabel>
            <T id="k8s.expressionSelectors" />
          </FormLabel>
          {rows.map((row, i) => {
            const path = `${name}[${i}]`
            return (
              <Stack
                key={i}
                spacing={1}
                useFlexGap
                sx={{
                  '@container expressions (min-width: 30rem)': {
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    '& > .MuiFormControl-root': { flex: 1, minWidth: 0 },
                  },
                }}
              >
                <TextField name={`${path}.key`} label={<T id="newE.scope.expressionKey" />} sx={{ flex: 1 }} />
                <FormControl>
                  <FormLabel>
                    <T id="newE.scope.expressionOperator" />
                  </FormLabel>
                  <Select
                    size="sm"
                    value={row.operator ?? null}
                    onBlur={() => setFieldTouched(`${path}.operator`, true)}
                    onChange={(_, operator) =>
                      operator &&
                      setFieldValue(path, {
                        key: row.key,
                        operator,
                        ...(takesExpressionValues(operator) && { values: row.values ?? [] }),
                      })
                    }
                  >
                    {Object.values(V1LabelSelectorOperator).map((op) => (
                      <Option key={op} value={op}>
                        {op}
                      </Option>
                    ))}
                  </Select>
                </FormControl>
                {takesExpressionValues(row.operator) && (
                  <AutocompleteField
                    name={`${path}.values`}
                    freeSolo
                    options={['""']}
                    sx={{ minWidth: 120 }}
                    label={<T id="newE.scope.expressionValues" />}
                  />
                )}
                <IconButton
                  size="sm"
                  variant="plain"
                  sx={{ alignSelf: 'flex-end' }}
                  onClick={() => remove(i)}
                  aria-label={intl.formatMessage({ id: 'newE.scope.removeExpression' })}
                >
                  <DeleteOutlinedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Stack>
            )
          })}
          <div>
            <Button size="sm" variant="outlined" onClick={() => push({ key: '', operator: 'In', values: [] })}>
              <T id="newE.scope.addExpression" />
            </Button>
          </div>
          {error && (
            <FormControl error>
              <FormHelperText>
                <T id={error} />
              </FormHelperText>
            </FormControl>
          )}
        </Stack>
      )}
    </FieldArray>
  )
}
