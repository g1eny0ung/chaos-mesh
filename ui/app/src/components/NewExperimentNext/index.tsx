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
import { Stale } from '@/api/queryUtils'
import { useGetCommonConfig } from '@/openapi'
import { useExperimentActions } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { Box, Button, Stack, ToggleButtonGroup } from '@mui/joy'
import { forwardRef, useId, useImperativeHandle, useState } from 'react'
import { useIntl } from 'react-intl'

import i18n, { T } from '@/components/T'
import YAML from '@/components/YAML'

import { parseYAML } from '@/lib/formikhelpers'

import CreateForm from './CreateForm'
import LoadFrom from './LoadFrom'

type PanelType = 'initial' | 'existing'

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
  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const { data: config } = useGetCommonConfig({ query: { enabled: false, staleTime: Stale.DAY } })

  const [panel, setPanel] = useState<PanelType>('initial')
  const panelId = useId()
  const intl = useIntl()
  const createLabel = i18n(inSchedule ? 'newS.title' : 'newE.create', intl)

  useImperativeHandle(ref, () => ({
    setPanel,
  }))

  const fillExperiment = ({ env, data }: ReturnType<typeof parseYAML>) => {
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

  const importExperiment = async (source: string, signal: AbortSignal) => {
    const { parseExperimentImport } = await import('@/lib/experimentImport')
    if (signal.aborted) return

    fillExperiment(
      parseExperimentImport(source, {
        inSchedule,
        useNewPhysicalMachine,
        dnsEnabled: config?.dns_server_create === true,
      }),
    )
  }

  return (
    <Box>
      {loadFrom && (
        <Stack
          direction="row"
          useFlexGap
          sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}
        >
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
          </ToggleButtonGroup>
          <YAML
            callback={importExperiment}
            ButtonProps={{ color: 'neutral', startDecorator: null, sx: { marginInlineStart: 'auto' } }}
          >
            <T id="newE.importFromYAML" />
          </YAML>
        </Stack>
      )}
      <Box id={panelId} sx={{ pt: 3 }}>
        <CreateForm inSchedule={inSchedule} inWorkflow={inWorkflow} onSubmit={onSubmit}>
          {panel === 'existing' && loadFrom ? (
            <LoadFrom
              key={namespace}
              namespace={namespace}
              callback={(resource) => fillExperiment(parseYAML(resource))}
              inSchedule={inSchedule}
              inWorkflow={inWorkflow}
            />
          ) : null}
        </CreateForm>
      </Box>
    </Box>
  )
}

export default forwardRef(NewExperiment)
