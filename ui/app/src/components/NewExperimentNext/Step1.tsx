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
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Box, Button, Divider, Typography } from '@mui/joy'
import type { FormikValues } from 'formik'
import { memo } from 'react'

import KubernetesActionEditor from '@/components/AutoForm/KubernetesActionFields'
import { type KubernetesKind, kubernetesActions, kubernetesKinds } from '@/components/AutoForm/kubernetesActionForm'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import { iconByKind, transByKind } from '@/lib/byKind'

import SelectionCard, { SelectionGrid } from './SelectionCard'
import HostTarget from './form/HostTarget'

const Step1 = ({ inSchedule, onDraft }: { inSchedule?: boolean; onDraft: (values: FormikValues) => void }) => {
  const {
    env,
    kindAction: [kind, action],
    step1,
    externalRevision,
  } = useExperimentStore()
  const { setEnv, setKindAction, setSpec, setStep1 } = useExperimentActions()

  const { data: config } = useGetCommonConfig({
    query: {
      enabled: false,
      staleTime: Stale.DAY,
    },
  })

  const kinds = kubernetesKinds(config?.dns_server_create === true, inSchedule ? 'scheduleField' : undefined)
  const actions = kubernetesActions(kind, action)

  const handleSelectTarget = (key: KubernetesKind) => {
    setKindAction([key, ''])
    setSpec({})
  }

  const handleSelectAction = (newAction: string) => {
    setKindAction([kind, newAction])
    setSpec({})
  }

  const handleSubmitStep1 = (values: Record<string, any>) => {
    const result = action
      ? {
          ...values,
          action,
        }
      : values

    if (import.meta.env.DEV) {
      console.info('Debug handleSubmitStep1:', result)
    }

    setSpec(result)
    setStep1(true)
  }

  const handleEdit = () => setStep1(false)

  return (
    <PanelCard sx={{ p: step1 ? 1.5 : undefined }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: step1 ? 0 : 2,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          {step1 && <CheckCircleRoundedIcon sx={{ color: 'var(--joy-palette-success-500)' }} />}
          <Typography level="title-md" component="div">
            {i18n('newE.sections.injectionTarget')}
          </Typography>
        </Box>
        {step1 && (
          <Button
            size="sm"
            variant="plain"
            color="neutral"
            startDecorator={<EditOutlinedIcon sx={{ fontSize: 18 }} />}
            onClick={handleEdit}
          >
            {i18n('common.edit')}
          </Button>
        )}
      </Box>
      <Box hidden={step1}>
        <SelectionGrid>
          {(['k8s', 'physic'] as const).map((option) => (
            <SelectionCard
              key={option}
              label={i18n(option === 'k8s' ? 'k8s.title' : 'physics.single')}
              icon={iconByKind(option)}
              selected={env === option}
              onSelect={() => setEnv(option)}
            />
          ))}
        </SelectionGrid>
        <Divider sx={{ my: 4 }} />
      </Box>
      <Box hidden={step1}>
        {env === 'physic' ? (
          <HostTarget key={externalRevision} action={action} onDraft={onDraft} onSubmit={handleSubmitStep1} />
        ) : (
          kind !== 'PhysicalMachineChaos' && (
            <>
              <SelectionGrid>
                {kinds.map((key) => (
                  <SelectionCard
                    key={key}
                    label={transByKind(key)}
                    icon={iconByKind(key)}
                    selected={kind === key}
                    onSelect={() => handleSelectTarget(key)}
                  />
                ))}
              </SelectionGrid>
              {kind && (
                <SelectionGrid withDivider>
                  {actions.map(({ key, name }) => (
                    <SelectionCard
                      key={key}
                      label={name}
                      selected={action === key}
                      onSelect={() => handleSelectAction(key)}
                    />
                  ))}
                </SelectionGrid>
              )}
              {kind && (action || actions.length === 0) && (
                <>
                  <Divider sx={{ my: 4 }} />
                  <KubernetesActionEditor
                    key={`${kind}-${action}-${externalRevision}`}
                    kind={kind}
                    action={action || undefined}
                    onDraft={onDraft}
                    onSubmit={handleSubmitStep1}
                  />
                </>
              )}
            </>
          )
        )}
      </Box>
    </PanelCard>
  )
}

export default memo(Step1)
