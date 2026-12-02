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
import { Link, Option, Typography } from '@mui/joy'
import { useFormikContext } from 'formik'
import type { FieldValidator } from 'formik'

import { SelectField, TextField } from '@/components/FormField'
import { T } from '@/components/T'

import type { ScheduleSpecific } from './types'

interface ScheduleFieldsProps {
  scope?: string
  validateSchedule?: FieldValidator
}

export default function ScheduleFields({ scope, validateSchedule }: ScheduleFieldsProps) {
  const { getFieldMeta } = useFormikContext()

  function fieldProps(key: keyof ScheduleSpecific, help = <T id={`newS.basic.${key}Helper`} />) {
    const name = scope ? `${scope}.${key}` : key
    const { error, touched } = getFieldMeta(name)
    return { name, error: touched && !!error, helperText: (touched && error) || help }
  }

  return (
    <>
      <TextField
        fast
        label={<T id="schedules.single" />}
        validate={validateSchedule}
        {...fieldProps(
          'schedule',
          <span>
            <T
              id="newS.basic.scheduleHelper"
              values={{
                crontabguru: (
                  <Link href="https://crontab.guru/" target="_blank" underline="always" level="inherit">
                    https://crontab.guru/
                  </Link>
                ),
              }}
            />
          </span>,
        )}
      />
      <TextField fast type="number" label={<T id="newS.basic.historyLimit" />} {...fieldProps('historyLimit')} />
      <SelectField label={<T id="newS.basic.concurrencyPolicy" />} {...fieldProps('concurrencyPolicy')}>
        <Option value="Forbid">
          <T id="newS.basic.forbid" />
        </Option>
        <Option value="Allow">
          <T id="newS.basic.allow" />
        </Option>
      </SelectField>
      <TextField
        fast
        type="number"
        label={<T id="newS.basic.startingDeadlineSeconds" />}
        endDecorator={
          <Typography level="body-sm">
            <T id="common.seconds" />
          </Typography>
        }
        {...fieldProps('startingDeadlineSeconds')}
      />
    </>
  )
}
