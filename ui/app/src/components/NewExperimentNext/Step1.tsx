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
import { Stale } from '@/api/queryUtils'
import { useGetCommonConfig } from '@/openapi'
import { useExperimentActions, useExperimentStore } from '@/zustand/experiment'
import { Box, Button, Divider, Typography } from '@mui/joy'
import { CircleCheckIcon, PencilIcon } from 'lucide-react'
import { memo } from 'react'
import type { FieldValues } from 'react-hook-form'
import { useIntl } from 'react-intl'

import KubernetesActionEditor from '@/components/AutoForm/KubernetesActionFields'
import { actionLabel } from '@/components/AutoForm/fieldMessages'
import { kubernetesActions, kubernetesKinds } from '@/components/AutoForm/kubernetesActionForm'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import { iconByKind, transByKind } from '@/lib/byKind'

import SelectionCard, { SelectionGrid } from './SelectionCard'
import HostTarget from './form/HostTarget'

const Step1 = ({
  inSchedule,
  onDraft,
  remoteCluster,
}: {
  inSchedule?: boolean
  remoteCluster?: string
  onDraft: (values: FieldValues) => void
}) => {
  const intl = useIntl()
  const {
    env,
    kindAction: [kind, action],
    step1,
    externalRevision,
  } = useExperimentStore()
  const { setEnv, setKindAction, confirmTarget, editTarget } = useExperimentActions()

  const { data: config } = useGetCommonConfig({
    query: {
      enabled: false,
      staleTime: Stale.DAY,
    },
  })

  const kinds = kubernetesKinds(config?.dns_server_create === true, inSchedule ? 'scheduleField' : undefined)
  const actions = kubernetesActions(kind)

  return (
    <PanelCard sx={{ p: step1 ? 1.5 : undefined }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: step1 ? 0 : { xs: 0, sm: 2 },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          {step1 && <CircleCheckIcon color="var(--joy-palette-success-500)" size={18} />}
          <Typography level="title-md" component="div">
            {i18n('newExperiment.sections.injectionTarget')}
          </Typography>
        </Box>
        {step1 && (
          <Button size="sm" variant="plain" color="neutral" startDecorator={<PencilIcon />} onClick={editTarget}>
            {i18n('common.edit')}
          </Button>
        )}
      </Box>
      <Box hidden={step1}>
        <SelectionGrid>
          {(['k8s', 'physic'] as const).map((option) => (
            <SelectionCard
              key={option}
              label={i18n(option === 'k8s' ? 'k8s.title' : 'physic.title')}
              icon={iconByKind(option)}
              selected={env === option}
              onSelect={() => setEnv(option)}
            />
          ))}
        </SelectionGrid>
        <Divider sx={{ mt: { xs: 1.5, sm: 2.5 }, mb: { xs: 0, sm: 2.5 } }} />
      </Box>
      <Box hidden={step1}>
        {env === 'physic' ? (
          <HostTarget key={externalRevision} action={action} onDraft={onDraft} onSubmit={confirmTarget} />
        ) : (
          kind !== 'PhysicalMachineChaos' && (
            <>
              <SelectionGrid name={inSchedule ? 'type' : 'kind'} label={i18n('newExperiment.target.faultType', intl)}>
                {kinds.map((key) => (
                  <SelectionCard
                    key={key}
                    label={key}
                    title={transByKind(key, intl)}
                    icon={iconByKind(key)}
                    selected={kind === key}
                    onSelect={() => setKindAction([key, ''], remoteCluster)}
                  />
                ))}
              </SelectionGrid>
              {actions.length > 0 && (
                <SelectionGrid withDivider name="action" label={i18n('newExperiment.target.faultAction', intl)}>
                  {actions.map((key) => (
                    <SelectionCard
                      key={key}
                      label={key}
                      title={actionLabel(intl, key)}
                      selected={action === key}
                      onSelect={() => setKindAction([kind, key], remoteCluster)}
                    />
                  ))}
                </SelectionGrid>
              )}
              {kind && (action || actions.length === 0) && (
                <Box sx={{ mt: 2 }}>
                  <KubernetesActionEditor
                    key={`${kind}-${action}-${externalRevision}`}
                    kind={kind}
                    action={action || undefined}
                    onDraft={onDraft}
                    onSubmit={confirmTarget}
                  />
                </Box>
              )}
            </>
          )
        )}
      </Box>
    </PanelCard>
  )
}

export default memo(Step1)
