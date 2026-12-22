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
import { Box, Checkbox, Option, Typography } from '@mui/joy'
import { useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { SelectField, SpecLabel, TextField } from '@/components/FormField'
import { T } from '@/components/T'

import StatusCheckTemplates from './StatusCheckTemplates'

const timing = [
  ['intervalSeconds', 'workflow.checkInterval', '10'],
  ['timeoutSeconds', 'workflow.checkTimeout', '1'],
  ['failureThreshold', 'workflow.failureThreshold', '3'],
  ['successThreshold', 'workflow.successThreshold', '1'],
  ['recordsHistoryLimit', 'newWorkflow.node.history', '100'],
] as const

const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 14rem),1fr))', gap: 1.5 }

export function StatusCheckSpecFields() {
  const intl = useIntl()
  const [mode, method, body] = useWatch({
    name: ['statusCheck.mode', 'statusCheck.http.method', 'statusCheck.http.body'],
  })

  return (
    <>
      <Box sx={{ ...grid, gridTemplateColumns: 'max-content minmax(0,1fr)' }}>
        <SelectField name="statusCheck.http.method" defaultValue="GET" label={<T id="fault.field.method" />}>
          <Option value="GET">GET</Option>
          <Option value="POST">POST</Option>
        </SelectField>
        <TextField
          name="statusCheck.http.url"
          inputProps={{ inputMode: 'url', autoCapitalize: 'none', spellCheck: false }}
          label={<T id="fault.field.url" />}
          placeholder="http://my-service/health"
        />
      </Box>
      <TextField
        name="requestHeaders"
        label={<T id="fault.field.requestHeaders" />}
        multiline
        rows={2}
        placeholder="Content-Type: application/json"
        inputProps={{ autoCapitalize: 'none', spellCheck: false }}
        helperText={<T id="newWorkflow.node.headersHint" />}
      />
      {(method === 'POST' || body) && (
        <TextField name="statusCheck.http.body" label={<T id="fault.field.body" />} multiline rows={3} />
      )}
      <TextField
        name="statusCheck.http.criteria.statusCode"
        helperText={<T id="newWorkflow.node.statusHint" />}
        label={<T id="newWorkflow.node.statusCode" />}
      />
      <TextField
        name="statusCheck.http.criteria.expression"
        helperText={<T id="newWorkflow.node.expressionHint" />}
        label={<T id="workflow.celExpression" />}
        placeholder={intl.formatMessage({ id: 'common.optionalExample' }, { example: 'response.ready == true' })}
        inputProps={{ spellCheck: false }}
      />
      <Typography level="title-md">
        <T id="newExperiment.sections.runSettings" />
      </Typography>
      <Box sx={grid}>
        <SelectField name="statusCheck.mode" defaultValue="Synchronous" label={<T id="workflow.checkMode" />}>
          <Option value="Synchronous">Synchronous</Option>
          <Option value="Continuous">Continuous</Option>
        </SelectField>
        <TextField name="statusCheck.duration" label={<T id="common.duration" />} placeholder="30s" />
        {timing.map(([key, label, placeholder]) => {
          const hint =
            key === 'successThreshold' && mode === 'Continuous' ? (
              <T id="newWorkflow.node.continuousSuccess" />
            ) : undefined
          return (
            <TextField
              key={key}
              name={`statusCheck.${key}`}
              helperText={hint}
              type="number"
              label={<T id={label} />}
              placeholder={placeholder}
              endDecorator={key.endsWith('Seconds') ? <T id="common.seconds" /> : undefined}
            />
          )
        })}
      </Box>
    </>
  )
}

export default function StatusCheckFields() {
  const { setValue } = useFormContext()
  const abortWithStatusCheck = useWatch({ name: 'abortWithStatusCheck' })
  return (
    <>
      <StatusCheckTemplates />
      <StatusCheckSpecFields />
      <Checkbox
        size="sm"
        label={
          <SpecLabel name="abortWithStatusCheck">
            <T id="workflow.abortOnFailure" />
          </SpecLabel>
        }
        checked={!!abortWithStatusCheck}
        onChange={(event) => setValue('abortWithStatusCheck', event.target.checked, { shouldDirty: true })}
      />
    </>
  )
}
