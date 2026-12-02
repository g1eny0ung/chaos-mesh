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
import { usePostExperiments } from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import { useExperimentActions } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import DoneAllIcon from '@mui/icons-material/DoneAll'
import { Box, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import { Submit } from '@/components/FormField'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import type { parseSubmit } from '@/lib/formikhelpers'

interface Step3Props {
  manifest: ReturnType<typeof parseSubmit>
  onSubmit?: (manifest: ReturnType<typeof parseSubmit>) => void
}

const Step3: ReactFCWithChildren<Step3Props> = ({ onSubmit, manifest }) => {
  const navigate = useNavigate()
  const intl = useIntl()

  const { setAlert } = useComponentActions()

  const debugMode = useSettingStore((state) => state.debugMode)
  const reset = useExperimentActions().reset

  const { mutateAsync } = usePostExperiments()

  const submitExperiment = () => {
    if (import.meta.env.DEV || debugMode) {
      console.info('Here is the experiment you are going to submit:', JSON.stringify(manifest, null, 2))
    }

    if (!debugMode) {
      if (onSubmit) {
        onSubmit(manifest)
      } else {
        mutateAsync({
          data: manifest,
        })
          .then(() => {
            setAlert({
              type: 'success',
              message: i18n('confirm.success.create', intl),
            })

            reset()

            navigate('/experiments')
          })
          .catch((error) => {
            if (import.meta.env.DEV) {
              console.error('Error submitting experiment:', error)
            }
          })
      }
    }
  }

  return (
    <PanelCard>
      <Typography level="title-md" component="div" sx={{ mb: 6 }}>
        {i18n('common.submit')}
      </Typography>
      <Box
        sx={{
          textAlign: 'center',
        }}
      >
        <DoneAllIcon sx={{ fontSize: '2.1875rem' }} />
        <Typography>{i18n('newE.configurationComplete')}</Typography>
      </Box>
      <Submit sx={{ mt: 3 }} onClick={submitExperiment} />
    </PanelCard>
  )
}

export default Step3
