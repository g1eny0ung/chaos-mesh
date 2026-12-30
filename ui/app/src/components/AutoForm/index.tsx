/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { useSettingStore } from '@/zustand/setting'
import { Box, Button, Checkbox, Divider, FormControl, FormHelperText, Option, Stack, Typography } from '@mui/joy'
import { type FieldValues, type UseFormSetError, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { Form, SelectField, SpecLabel, TextField, useZodForm } from '@/components/FormField'
import ScheduleFields from '@/components/Schedule/ScheduleFields'
import { data as scheduleInitialValues } from '@/components/Schedule/types'
import Scope, { RemoteTargetNotice } from '@/components/Scope'
import { T } from '@/components/T'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { usesPhysicalMachineSelector } from '@/lib/physicalMachineSpec'

import { HostActionFields } from './HostActionFields'
import { KubernetesActionFields } from './KubernetesActionFields'
import SaveFormButton from './SaveFormButton'
import StatusCheckFields from './StatusCheckFields'
import { scopeInitialValues } from './data'
import { hostActionInitialValues } from './hostActionForm'
import { kubernetesActionForm } from './kubernetesActionForm'
import { isInstant, workflowSchema } from './validation'

export interface AutoFormProps {
  kind: string // e.g. 'PodChaos'
  act?: string // e.g. 'pod-failure'
  onCancel: () => void
  initialValues?: FieldValues
  onSubmit: (values: FieldValues, setError: UseFormSetError<FieldValues>) => void
  children?: (dirty: boolean) => React.ReactNode
}

const emptyNamespaces: string[] = []

export default function AutoForm({
  kind,
  act: action,
  children,
  onCancel,
  initialValues: saved,
  onSubmit,
}: AutoFormProps) {
  const intl = useIntl()
  const kindAction = action ? `${kind} / ${action}` : kind

  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const isHost = kind === 'PhysicalMachineChaos'
  const hasHostSelector = usesPhysicalMachineSelector(saved ?? {}, useNewPhysicalMachine)
  const isStatusCheck = kind === 'StatusCheck'
  const definition = experimentDefinition(kind)
  const hasTargetScope = definition?.hasSelector === true

  const kubernetesForm = definition && !isHost ? kubernetesActionForm(kind, action, saved, true) : undefined
  const initialValues: FieldValues = {
    name: '',
    deadline: '',
    templateType: kind,
    action,
    ...(isStatusCheck && {
      requestHeaders: '',
      statusCheck: { type: 'HTTP', http: { url: '', criteria: { statusCode: '200' } } },
    }),
    ...(hasTargetScope && scopeInitialValues(isHost ? 'physic' : 'k8s', hasHostSelector)),
    ...(isHost && !hasHostSelector && { address: [] }),
    ...(kubernetesForm?.initial ?? saved),
    ...(isHost &&
      action && {
        remoteCluster: saved?.remoteCluster ?? '',
        ...hostActionInitialValues(action, saved),
      }),
  }

  const { data: namespaces = emptyNamespaces } = useGetCommonChaosAvailableNamespaces({
    query: {
      enabled: !!initialValues.selector,
      staleTime: Stale.DAY,
    },
  })

  const form = useZodForm(initialValues, workflowSchema(kind, action, hasHostSelector, saved, kubernetesForm))
  const [scheduled, remoteCluster] = useWatch({ control: form.control, name: ['scheduled', 'remoteCluster'] })

  function toggleSchedule(enabled: boolean) {
    const schedule = { ...scheduleInitialValues, scheduled: true, duration: '', startingDeadlineSeconds: '' }
    if (enabled) {
      for (const [key, value] of Object.entries(schedule)) form.setValue(key, value, { shouldDirty: true })
    } else {
      form.unregister(Object.keys(schedule), { keepDefaultValue: true })
      if (saved?.scheduled) form.setValue('scheduled', false, { shouldDirty: true })
      if (isInstant(kind, action) && !saved?.deadline) form.setValue('deadline', '', { shouldDirty: true })
    }
    form.clearErrors(['deadline', ...Object.keys(schedule)])
  }

  return (
    <Form
      methods={form}
      onSubmit={(values) => onSubmit(values, form.setError)}
      style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Typography
        component="h2"
        level="title-lg"
        sx={{ pl: { xs: 2, sm: 3 }, pr: 6, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        {kindAction}
      </Typography>
      <Stack
        spacing={1.5}
        sx={{ p: { xs: 2, sm: 3 }, flex: 1, minHeight: 0, overflowY: 'auto', scrollPaddingBlock: 16 }}
      >
        {/* Optional controls register undefined keys that can keep isDirty true after an edit is reverted. */}
        {children?.(Object.keys(form.formState.dirtyFields).length > 0)}
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,14rem),1fr))',
          }}
        >
          <TextField name="name" label={<T id="common.name" />} helperText={<T id="newWorkflow.node.nameHelper" />} />
          {(!isInstant(kind, action) || scheduled || !!initialValues.deadline) && (
            <TextField
              name="deadline"
              label={<T id="newWorkflow.node.deadline" />}
              helperText={<T id="newWorkflow.node.deadlineHelper" />}
            />
          )}
        </Box>
        {(definition || isStatusCheck) && <Divider />}
        {action && (
          <SelectField
            name="action"
            label={<T id="newExperiment.target.hostAction" />}
            helperText={<T id="newWorkflow.node.actionHint" />}
            disabled
          >
            <Option value={action}>{action}</Option>
          </SelectField>
        )}
        {isStatusCheck ? (
          <StatusCheckFields />
        ) : isHost && action ? (
          <HostActionFields action={action} includeRemoteCluster />
        ) : kubernetesForm ? (
          <KubernetesActionFields form={kubernetesForm} />
        ) : null}
        {!hasTargetScope && remoteCluster && <RemoteTargetNotice cluster={remoteCluster} />}
        {hasTargetScope && (
          <>
            <Divider />
            <Typography component="h6" level="title-lg">
              <T id="newExperiment.sections.targetScope" />
            </Typography>
            <Scope
              env={isHost ? 'physic' : 'k8s'}
              namespaces={namespaces}
              remoteCluster={remoteCluster}
              useHostSelector={hasHostSelector}
              autoSelectNamespace={!isHost || !saved}
            />
            <Divider />
          </>
        )}
        {definition?.scheduledNodeField && (
          <>
            <FormControl>
              <Checkbox
                size="sm"
                label={
                  <SpecLabel name="schedule">
                    <T id="newWorkflow.node.scheduled" />
                  </SpecLabel>
                }
                checked={!!scheduled}
                onChange={(event) => toggleSchedule(event.target.checked)}
              />
              <FormHelperText>
                <T id="newWorkflow.node.scheduleHint" values={{ name: kindAction }} />
              </FormHelperText>
            </FormControl>
            {scheduled && (
              <>
                <ScheduleFields />
                {definition.hasDuration && (!isInstant(kind, action) || initialValues.duration) && (
                  <TextField
                    name="duration"
                    label={<T id="newWorkflow.node.runDuration" />}
                    placeholder={intl.formatMessage({ id: 'common.optionalExample' }, { example: '30s' })}
                    helperText={<T id="newWorkflow.node.runDurationHint" />}
                  />
                )}
              </>
            )}
          </>
        )}
      </Stack>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          justifyContent: 'flex-end',
          px: { xs: 2, sm: 3 },
          py: 1.5,
          pb: 'max(12px, env(safe-area-inset-bottom))',
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button size="sm" variant="outlined" color="neutral" type="button" onClick={onCancel}>
          <T id="common.cancel" />
        </Button>
        <SaveFormButton label="newWorkflow.node.save" />
      </Stack>
    </Form>
  )
}
