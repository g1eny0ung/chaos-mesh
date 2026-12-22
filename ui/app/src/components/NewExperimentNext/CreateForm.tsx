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
import { useSettingStore } from '@/zustand/setting'
import { Box, Skeleton, Stack, Typography } from '@mui/joy'
import { dump } from 'js-yaml'
import { type ReactNode, Suspense, lazy, memo, useCallback, useDeferredValue, useState } from 'react'
import type { FieldValues } from 'react-hook-form'

import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'
import YAMLActions from '@/components/YAMLEditor/Actions'

import { type ExperimentFormValues, parseSubmit } from '@/lib/experimentForm'

import Step1 from './Step1'
import Step2 from './Step2'
import Step3 from './Step3'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))
const twoColumns = '@container creation (min-width: 54rem)'

interface CreateFormProps {
  children?: ReactNode
  inSchedule?: boolean
}

function useFormDraft<T extends FieldValues>(source: FieldValues) {
  const [draft, setDraft] = useState<{ source: FieldValues; values: T }>()
  const updateDraft = useCallback((values: T) => setDraft({ source, values }), [source])
  return [draft?.source === source ? draft.values : undefined, updateDraft] as const
}

export default function CreateForm({ children, inSchedule }: CreateFormProps) {
  const {
    env,
    kindAction: [kind, action],
    step1,
    step2,
    externalRevision,
    basic,
    spec,
  } = useExperimentStore()
  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const [actionDraft, setActionDraft] = useFormDraft(spec)
  const [basicDraft, setBasicDraft] = useFormDraft<ExperimentFormValues>(basic)
  const config = (!step2 && basicDraft) || basic
  const parameters = (!step1 && actionDraft) || spec
  const manifest = parseSubmit(
    env,
    kind,
    {
      metadata: config.metadata ?? { name: '' },
      spec: { ...config.spec, ...parameters, ...(action && { action }) },
    },
    { inSchedule, useNewPhysicalMachine },
  )
  const confirmed = Boolean(kind) && step1 && step2

  return (
    <Box sx={{ container: 'creation / inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 1.5, sm: 3 },
          gridTemplateColumns: 'minmax(0, 1fr)',
          alignItems: 'start',
          [twoColumns]: { gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)' },
        }}
      >
        {children ?? (
          <Stack spacing={{ xs: 1.5, sm: 3 }} sx={{ minWidth: 0 }}>
            <Step1 remoteCluster={parameters.remoteCluster} inSchedule={inSchedule} onDraft={setActionDraft} />
            <Step2
              key={`${env}-${externalRevision}`}
              inSchedule={inSchedule}
              remoteCluster={parameters.remoteCluster ?? config.spec?.remoteCluster}
              onDraft={setBasicDraft}
            />
            {confirmed && <Step3 manifest={manifest} inSchedule={inSchedule} />}
          </Stack>
        )}
        <YamlPreview manifest={manifest} confirmed={confirmed} />
      </Box>
    </Box>
  )
}

function YamlPreview({ manifest, confirmed }: { manifest: ReturnType<typeof parseSubmit>; confirmed: boolean }) {
  const deferred = useDeferredValue(manifest)
  return <PreviewContent manifest={confirmed ? manifest : deferred} confirmed={confirmed} />
}

const PreviewContent = memo(function PreviewContent({
  manifest,
  confirmed,
}: {
  manifest: ReturnType<typeof parseSubmit>
  confirmed: boolean
}) {
  const yaml = dump(manifest)
  return (
    <PanelCard component="section" sx={{ minWidth: 0, [twoColumns]: { position: 'sticky', top: 16 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography level="title-md" component="h2">
          <T id={confirmed ? 'newExperiment.yamlPreview' : 'newExperiment.yamlDraft'} />
        </Typography>
        <YAMLActions getValue={() => yaml} />
      </Stack>
      <Box sx={{ height: 'clamp(16rem, 52dvh, 40rem)', [twoColumns]: { height: 'clamp(12rem, 65dvh, 48rem)' } }}>
        <Suspense fallback={<Skeleton variant="rectangular" sx={{ height: '100%', borderRadius: 'sm' }} />}>
          <YAMLEditor readOnly data={yaml} />
        </Suspense>
      </Box>
    </PanelCard>
  )
})
