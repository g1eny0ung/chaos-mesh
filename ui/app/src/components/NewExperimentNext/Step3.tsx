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
import { usePostExperiments, usePostSchedules } from '@/openapi'
import type { V1alpha1Schedule } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useExperimentActions } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import { Submit } from '@/components/FormField'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import type { parseSubmit } from '@/lib/experimentForm'

import ImpactPreview from './ImpactPreview'

interface Step3Props {
  manifest: ReturnType<typeof parseSubmit>
  inSchedule?: boolean
}

export default function Step3({ manifest, inSchedule }: Step3Props) {
  const navigate = useNavigate()
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const { reset } = useExperimentActions()
  const debugMode = useSettingStore((state) => state.debugMode)
  const experiment = usePostExperiments()
  const schedule = usePostSchedules()

  async function submit() {
    if (import.meta.env.DEV || debugMode) {
      console.info('Here is the resource you are going to submit:', JSON.stringify(manifest, null, 2))
    }
    if (debugMode) return

    try {
      if (inSchedule) {
        await schedule.mutateAsync({ data: manifest as V1alpha1Schedule })
      } else {
        await experiment.mutateAsync({ data: manifest })
      }
    } catch (error) {
      if (import.meta.env.DEV) console.error(error)
      return
    }

    setAlert({ type: 'success', message: i18n('confirm.success.create', intl) })
    reset()
    navigate(inSchedule ? '/schedules' : '/experiments')
  }

  return (
    <PanelCard>
      <ImpactPreview manifest={manifest} />
      <Submit onClick={submit} />
    </PanelCard>
  )
}
