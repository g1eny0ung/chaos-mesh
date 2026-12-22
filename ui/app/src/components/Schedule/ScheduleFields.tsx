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
import { Option, Stack, Typography } from '@mui/joy'
import { CalendarClockIcon } from 'lucide-react'
import { useState } from 'react'
import { get, useFormState, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { SelectField, TextField } from '@/components/FormField'
import { FormSection, SectionToggle } from '@/components/FormField/FormSection'
import { T } from '@/components/T'

import CronInput from './CronInput'
import type { ScheduleSpecific } from './types'

export default function ScheduleFields({ scope }: { scope?: string }) {
  const intl = useIntl()
  const [expanded, setExpanded] = useState(!scope)
  const path = (key: keyof ScheduleSpecific) => (scope ? `${scope}.${key}` : key)
  const optional = intl.formatMessage({ id: 'common.optional' })

  function fieldProps(key: keyof ScheduleSpecific) {
    return {
      name: path(key),
      label: <T id={`newSchedule.basic.${key}`} />,
      helperText: <T id={`newSchedule.basic.${key}Helper`} />,
    }
  }

  const policy = fieldProps('concurrencyPolicy')
  const limit = fieldProps('historyLimit')
  const deadline = fieldProps('startingDeadlineSeconds')
  const names = [policy.name, limit.name, deadline.name]
  const [concurrencyPolicy, historyLimit, startingDeadlineSeconds] = useWatch({ name: names })
  const { errors } = useFormState({ name: names })
  if (!expanded && names.some((name) => get(errors, name))) setExpanded(true)

  const fields = (
    <>
      <CronInput name={path('schedule')} />
      {expanded && (
        <>
          <SelectField defaultValue="Forbid" {...policy}>
            <Option value="Forbid">Forbid</Option>
            <Option value="Allow">Allow</Option>
          </SelectField>
          <TextField type="number" placeholder={optional} {...limit} />
          <TextField
            type="number"
            placeholder={optional}
            {...deadline}
            endDecorator={
              <Typography level="body-sm">
                <T id="common.seconds" />
              </Typography>
            }
          />
        </>
      )}
    </>
  )

  if (!scope) return fields

  const summary = [
    concurrencyPolicy,
    historyLimit && intl.formatMessage({ id: 'newSchedule.history' }, { count: historyLimit }),
    startingDeadlineSeconds && intl.formatMessage({ id: 'newSchedule.deadline' }, { seconds: startingDeadlineSeconds }),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <FormSection
      title="newSchedule.execution"
      icon={<CalendarClockIcon />}
      action={
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography level="body-xs">{summary}</Typography>
          <SectionToggle open={expanded} onClick={() => setExpanded(!expanded)}>
            <T id="newSchedule.options" />
          </SectionToggle>
        </Stack>
      }
    >
      {fields}
    </FormSection>
  )
}
