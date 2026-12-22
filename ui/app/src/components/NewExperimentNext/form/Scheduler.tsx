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
import { Switch, Typography } from '@mui/joy'
import { TimerIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { isInstant } from '@/components/AutoForm/validation'
import { TextField } from '@/components/FormField'
import { FormSection } from '@/components/FormField/FormSection'
import { T } from '@/components/T'

interface SchedulerProps {
  inSchedule: boolean
  continuous: boolean
  onContinuousChange: (checked: boolean) => void
}

export default function Scheduler({ inSchedule, continuous, onContinuousChange }: SchedulerProps) {
  const kindAction = useExperimentStore((state) => state.kindAction)
  const { setValue, clearErrors } = useFormContext()
  const intl = useIntl()
  const instant = isInstant(...kindAction)
  const duration = useWatch({ name: 'spec.duration' })

  // Only drop the previous action's duration. Imported PodChaos can explicitly include one.
  const previousAction = useRef(kindAction)
  useEffect(() => {
    if (instant && previousAction.current !== kindAction) setValue('spec.duration', '', { shouldValidate: true })
    previousAction.current = kindAction
  }, [kindAction, instant, setValue])

  if (instant && !duration) return null

  return (
    <FormSection
      title={inSchedule ? 'newSchedule.singleRun' : 'newExperiment.sections.runSettings'}
      icon={<TimerIcon />}
      action={
        !inSchedule &&
        !instant && (
          <Typography
            component="label"
            level="body-sm"
            endDecorator={
              <Switch
                size="sm"
                checked={continuous}
                onChange={(event) => {
                  onContinuousChange(event.target.checked)
                  if (event.target.checked) {
                    setValue('spec.duration', '', { shouldDirty: true })
                    clearErrors('spec.duration')
                  }
                }}
              />
            }
          >
            <T id="newExperiment.run.continuousWithoutDuration" />
          </Typography>
        )
      }
    >
      {!continuous && (
        <TextField
          name="spec.duration"
          label={<T id="common.duration" />}
          disabled={instant}
          placeholder={instant ? undefined : intl.formatMessage({ id: 'newExperiment.run.example' })}
        />
      )}
    </FormSection>
  )
}
