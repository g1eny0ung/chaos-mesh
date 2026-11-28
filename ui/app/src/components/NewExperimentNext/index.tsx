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
import { useNamespace } from '@/api/namespace'
import { useExperimentActions, useExperimentStore } from '@/zustand/experiment'
import { Box, Button, Stack, ToggleButtonGroup } from '@mui/joy'
import { forwardRef, useId, useImperativeHandle, useState } from 'react'
import { useIntl } from 'react-intl'

import i18n from '@/components/T'

import { parseYAML } from '@/lib/formikhelpers'

import ByYAML from './ByYAML'
import LoadFrom from './LoadFrom'
import Step1 from './Step1'
import Step2 from './Step2'
import Step3 from './Step3'

type PanelType = 'initial' | 'existing' | 'yaml'

export interface NewExperimentHandles {
  setPanel: React.Dispatch<React.SetStateAction<PanelType>>
}

interface NewExperimentProps {
  onSubmit?: (parsedValues: any) => void
  loadFrom?: boolean
  inWorkflow?: boolean
  inSchedule?: boolean
}

const NewExperiment: React.ForwardRefRenderFunction<NewExperimentHandles, NewExperimentProps> = (
  { onSubmit, loadFrom = true, inWorkflow, inSchedule },
  ref,
) => {
  const { setExternalExp } = useExperimentActions()
  const namespace = useNamespace()
  const env = useExperimentStore((state) => state.env)

  const [panel, setPanel] = useState<PanelType>('initial')
  const panelId = useId()
  const intl = useIntl()
  const createLabel = i18n(inSchedule ? 'newS.title' : 'newE.create', intl)

  useImperativeHandle(ref, () => ({
    setPanel,
  }))

  const fillExperiment = (original: any) => {
    const { env, data } = parseYAML(original)
    const { kind, basic, spec } = data

    const action = spec.action ?? ''

    setExternalExp({
      env,
      kindAction: [kind, action],
      spec,
      basic,
    })

    setPanel('initial')
  }

  return (
    <Box>
      {loadFrom && (
        <ToggleButtonGroup
          aria-label={createLabel}
          size="sm"
          variant="outlined"
          buttonFlex="1 1 auto"
          value={panel}
          onChange={(_, value) => {
            if (value !== null) setPanel(value)
          }}
          sx={{
            width: 'fit-content',
            maxWidth: '100%',
            '& > .MuiButton-root[aria-pressed="true"]': {
              bgcolor: 'primary.softBg',
              color: 'primary.softColor',
            },
          }}
        >
          <Button value="initial" aria-controls={panelId}>
            {createLabel}
          </Button>
          <Button value="existing" aria-controls={panelId}>
            {i18n(inSchedule ? 'newS.loadExistingSchedule' : 'newE.loadExistingExperiment', intl)}
          </Button>
          <Button value="yaml" aria-controls={panelId}>
            {i18n('newE.createFromYAML', intl)}
          </Button>
        </ToggleButtonGroup>
      )}
      <Box id={panelId} sx={{ pt: 3 }}>
        {panel === 'initial' && (
          <Stack spacing={3}>
            <Step1 inSchedule={inSchedule} />
            <Step2 key={env} inWorkflow={inWorkflow} inSchedule={inSchedule} />
            <Step3 onSubmit={onSubmit ? onSubmit : undefined} inSchedule={inSchedule} />
          </Stack>
        )}
        {panel === 'existing' && loadFrom && (
          <LoadFrom
            key={namespace}
            namespace={namespace}
            callback={fillExperiment}
            inSchedule={inSchedule}
            inWorkflow={inWorkflow}
          />
        )}
        {panel === 'yaml' && <ByYAML callback={fillExperiment} />}
      </Box>
    </Box>
  )
}

export default forwardRef(NewExperiment)
