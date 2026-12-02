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
import { useExperimentStore } from '@/zustand/experiment'
import { Box, Switch, Typography } from '@mui/joy'
import { FormikErrors, FormikTouched, getIn, useFormikContext } from 'formik'
import { useState } from 'react'

import { TextField } from '@/components/FormField'
import ScheduleFields from '@/components/Schedule/ScheduleFields'
import i18n from '@/components/T'

import { validateDuration, validateSchedule } from '@/lib/formikhelpers'

function isInstant(kind: string, action: string) {
  if (kind === 'PodChaos' && (action === 'pod-kill' || action === 'container-kill')) {
    return true
  }

  return false
}

interface SchedulerProps {
  errors: FormikErrors<Record<string, any>>
  touched: FormikTouched<Record<string, any>>
  inSchedule?: boolean
  hasDuration?: boolean
}

const Scheduler: ReactFCWithChildren<SchedulerProps> = ({
  errors,
  touched,
  inSchedule = false,
  hasDuration = true,
}) => {
  const { fromExternal, kindAction, basic } = useExperimentStore()
  const { values, setFieldValue } = useFormikContext<Record<string, any>>()
  const [kind, action] = kindAction
  const instant = isInstant(kind, action)

  const [continuous, setContinuous] = useState(() => !inSchedule && fromExternal && !basic.spec?.duration)

  const handleChecked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked

    setContinuous(checked)

    if (checked && (getIn(values, 'spec.duration') as string) !== '') {
      setFieldValue('spec.duration', '')
    }
  }

  return (
    <>
      <Typography sx={{ fontWeight: 500 }}>{i18n('newE.sections.runSettings')}</Typography>
      {!inSchedule && hasDuration && (
        <Box component="label" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
          <Typography component="span" level="body-sm" color={instant ? 'neutral' : undefined}>
            {i18n('newE.run.continuousWithoutDuration')}
          </Typography>
          <Switch
            color={continuous ? 'primary' : 'neutral'}
            variant={continuous ? 'solid' : 'outlined'}
            size="sm"
            checked={continuous}
            disabled={instant}
            onChange={handleChecked}
            slotProps={{ input: { name: 'continuous' } }}
            sx={{ flexShrink: 0 }}
          />
        </Box>
      )}

      {inSchedule && <ScheduleFields scope="spec" validateSchedule={validateSchedule()} />}

      {hasDuration && !continuous && (
        <TextField
          name="spec.duration"
          label={i18n('common.duration')}
          validate={instant ? undefined : validateDuration()}
          helperText={
            getIn(errors, 'spec.duration') && getIn(touched, 'spec.duration')
              ? getIn(errors, 'spec.duration')
              : i18n('common.durationHelper')
          }
          error={getIn(errors, 'spec.duration') && getIn(touched, 'spec.duration') ? true : false}
          disabled={instant}
        />
      )}
    </>
  )
}

export default Scheduler
