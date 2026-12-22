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
import { useAuthStore } from '@/zustand/auth'
import { useExperimentActions } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { Box, Button, Stack, ToggleButtonGroup } from '@mui/joy'
import { useId, useState } from 'react'
import { useIntl } from 'react-intl'

import { SpecFields } from '@/components/FormField'
import i18n, { T } from '@/components/T'
import YAML from '@/components/YAML'

import { parseYAML } from '@/lib/experimentForm'

import CreateForm from './CreateForm'
import LoadFrom from './LoadFrom'

type PanelType = 'initial' | 'existing'

export default function NewExperiment({ inSchedule }: { inSchedule?: boolean }) {
  const { setExternalExp } = useExperimentActions()
  const namespace = useNamespace()
  const canLoadExisting = useAuthStore((state) => !!state.namespace)
  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const { data: config } = useGetCommonConfig({ query: { enabled: false, staleTime: Stale.DAY } })

  const [panel, setPanel] = useState<PanelType>('initial')
  const panelId = useId()
  const intl = useIntl()
  const createLabel = i18n(inSchedule ? 'newSchedule.title' : 'newExperiment.create', intl)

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
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: { xs: 1, sm: 1.5 } }}
      >
        <ToggleButtonGroup
          aria-label={createLabel}
          size="sm"
          variant="outlined"
          buttonFlex="1 1 auto"
          value={canLoadExisting ? panel : 'initial'}
          onChange={(_, value) => {
            if (value !== null) setPanel(value)
          }}
          sx={{
            width: 'fit-content',
            maxWidth: '100%',
            '& > .MuiButton-root': { px: { xs: 0.75, sm: 1.5 } },
            '& > .MuiButton-root[aria-pressed="true"]': {
              bgcolor: 'primary.softBg',
              color: 'primary.softColor',
            },
          }}
        >
          <Button value="initial" aria-controls={panelId}>
            {createLabel}
          </Button>
          {canLoadExisting && (
            <Button value="existing" aria-controls={panelId}>
              {i18n(inSchedule ? 'newSchedule.loadExistingSchedule' : 'newExperiment.loadExistingExperiment', intl)}
            </Button>
          )}
        </ToggleButtonGroup>
        <YAML
          callback={importExperiment}
          ButtonProps={{ color: 'neutral', startDecorator: null, sx: { marginInlineStart: 'auto' } }}
        >
          <T id="newExperiment.importFromYAML" />
        </YAML>
      </Stack>
      <Box id={panelId} sx={{ pt: { xs: 1.5, sm: 3 } }}>
        <SpecFields>
          <CreateForm inSchedule={inSchedule}>
            {panel === 'existing' && canLoadExisting ? (
              <LoadFrom
                key={namespace}
                namespace={namespace}
                callback={(resource) => fillExperiment(parseYAML(resource, { clone: true }))}
                inSchedule={inSchedule}
              />
            ) : null}
          </CreateForm>
        </SpecFields>
      </Box>
    </Box>
  )
}
