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
import { V1LabelSelectorOperator } from '@/openapi/index.schemas'
import { Button, FormControl, FormHelperText, FormLabel, IconButton, Option, Stack } from '@mui/joy'
import { Trash2Icon } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { AutocompleteField, SelectField, SpecLabel, TextField } from '@/components/FormField'
import { T } from '@/components/T'

import { takesExpressionValues } from '@/lib/selectorSpec'

function Expression({ path, onRemove }: { path: string; onRemove: () => void }) {
  const intl = useIntl()
  const { setValue } = useFormContext()
  const operator = useWatch({ name: `${path}.operator` })
  return (
    <Stack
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
      <TextField name={`${path}.key`} label={<T id="newExperiment.scope.expressionKey" />} sx={{ flex: 1 }} />
      <SelectField
        name={`${path}.operator`}
        label={<T id="newExperiment.scope.expressionOperator" />}
        onChange={(_, next) => {
          if (!takesExpressionValues(next)) setValue(`${path}.values`, [], { shouldDirty: true })
        }}
      >
        {Object.values(V1LabelSelectorOperator).map((op) => (
          <Option key={op} value={op}>
            {op}
          </Option>
        ))}
      </SelectField>
      {takesExpressionValues(operator) && (
        <AutocompleteField
          name={`${path}.values`}
          freeSolo
          options={['""']}
          sx={{ minWidth: 120 }}
          label={<T id="newExperiment.scope.expressionValues" />}
        />
      )}
      <IconButton
        size="sm"
        variant="plain"
        sx={{ alignSelf: 'flex-end' }}
        onClick={onRemove}
        aria-label={intl.formatMessage({ id: 'newExperiment.scope.removeExpression' })}
      >
        <Trash2Icon size={16} />
      </IconButton>
    </Stack>
  )
}

export default function Expressions({ name, error }: { name: string; error?: string }) {
  const { fields, append, remove } = useFieldArray({ name })
  return (
    <Stack spacing={1} sx={{ container: 'expressions / inline-size' }}>
      <FormLabel>
        <SpecLabel name={name}>
          <T id="k8s.expressionSelectors" />
        </SpecLabel>
      </FormLabel>
      {fields.map((row, index) => (
        <Expression key={row.id} path={`${name}.${index}`} onRemove={() => remove(index)} />
      ))}
      <div>
        <Button size="sm" variant="outlined" onClick={() => append({ key: '', operator: 'In', values: [] })}>
          <T id="newExperiment.scope.addExpression" />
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
  )
}
