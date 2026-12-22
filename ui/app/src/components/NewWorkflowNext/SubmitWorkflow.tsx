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
import { Stale, isPermissionDenied } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces, usePostWorkflows } from '@/openapi'
import { useSettingStore } from '@/zustand/setting'
import { Alert, Box, Button, Option, Skeleton, Stack, Typography } from '@mui/joy'
import { dump } from 'js-yaml'
import { Suspense, lazy, memo } from 'react'
import { useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'

import AppDialog from '@/components/AppDialog'
import { message } from '@/components/AutoForm/constraints'
import { resourceNameSchema, workflowDeadlineSchema } from '@/components/AutoForm/validation'
import { Form, SelectField, Submit, TextField, useZodForm } from '@/components/FormField'
import { T } from '@/components/T'
import YAMLActions from '@/components/YAMLEditor/Actions'

import { workflowExperiment } from '@/lib/experimentCatalog'
import { isResourceName } from '@/lib/resourceMetadata'

import type { WorkflowDocument, WorkflowDraft } from './utils/convert'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

type WorkflowBasic = Pick<WorkflowDraft, 'name' | 'namespace' | 'deadline'>

function buildWorkflow(workflow: WorkflowDocument, values: WorkflowBasic): WorkflowDocument {
  const { name, namespace, deadline } = values
  const { entry, templates } = workflow.spec
  return {
    ...workflow,
    metadata: { ...workflow.metadata, name: name.trim() || undefined, namespace: namespace || undefined },
    spec: {
      entry,
      templates: templates.map((template) => {
        if (template.name !== entry) return template
        const { deadline: _deadline, ...rest } = template
        return deadline.trim() ? { ...rest, deadline: deadline.trim() } : rest
      }),
    },
  }
}

interface SubmitWorkflowProps {
  workflow: WorkflowDocument
  draft?: WorkflowDraft
  onClose: (draft: WorkflowDraft) => void
}

export default function SubmitWorkflow({ workflow, draft, onClose }: SubmitWorkflowProps) {
  const navigate = useNavigate()
  const debugMode = useSettingStore((state) => state.debugMode)
  const { mutateAsync, error, isPending } = usePostWorkflows()
  const {
    data: namespaces = [],
    isFetching,
    isError,
    refetch,
  } = useGetCommonChaosAvailableNamespaces({ query: { staleTime: Stale.DAY } })
  const noNamespaces = namespaces.length === 0
  const namespaceMessage = isFetching
    ? 'newWorkflow.namespaceLoading'
    : isError
      ? 'newWorkflow.namespaceLoadFailed'
      : 'newWorkflow.noNamespaces'

  const { entry, templates } = workflow.spec
  const root = templates.find((t) => t.name === entry)!
  const sourceDeadline = root.deadline ?? ''
  const initialValues: WorkflowBasic = {
    name: draft?.name ?? workflow.metadata.name ?? '',
    namespace: draft?.namespace ?? workflow.metadata.namespace ?? '',
    deadline: draft?.entry === entry && draft.sourceDeadline === sourceDeadline ? draft.deadline : sourceDeadline,
  }
  const form = useZodForm(
    initialValues,
    z.object({
      name: resourceNameSchema,
      namespace: z.string().refine((value) => namespaces.includes(value), message('validation.namespace')),
      deadline: workflowDeadlineSchema(root.templateType, workflowExperiment(root).spec?.action, !sourceDeadline),
    }),
  )
  const { isSubmitting } = form.formState
  const [name, namespace, deadline] = useWatch({ control: form.control, name: ['name', 'namespace', 'deadline'] })
  const unavailable = !!namespace && !namespaces.includes(namespace)

  const submitWorkflow = async (values: WorkflowBasic) => {
    if (isPending) return
    const data = buildWorkflow(workflow, values)
    if (debugMode) {
      console.info('submitWorkflow => payload', data)
      return
    }
    try {
      await mutateAsync({ data })
      navigate('/workflows')
    } catch {
      // The API interceptor reports general failures. Keep the draft open for retry.
    }
  }

  return (
    <AppDialog
      open
      onClose={isSubmitting ? undefined : () => onClose({ ...form.getValues(), entry, sourceDeadline })}
      title={<T id="newWorkflow.submitTitle" />}
      modalDialogProps={{ sx: { width: 1024, height: 'min(720px, calc(100dvh - 32px))' } }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2fr) minmax(0, 3fr)' },
          gap: 3,
          height: { md: '100%' },
          minHeight: { md: 0 },
        }}
      >
        <Form methods={form} onSubmit={submitWorkflow}>
          <Stack spacing={1.5}>
            <TextField
              name="name"
              disabled={isSubmitting}
              label={<T id="common.name" />}
              helperText={<T id="newWorkflow.nameHelper" />}
            />
            <SelectField
              name="namespace"
              label={<T id="k8s.namespace" />}
              disabled={isSubmitting || noNamespaces}
              helperText={
                noNamespaces ? (
                  <span role="status">
                    <T id={namespaceMessage} />
                  </span>
                ) : unavailable ? (
                  <T id="newWorkflow.namespaceUnavailable" values={{ name: namespace }} />
                ) : (
                  <T id="newExperiment.basic.resourceNamespaceHelper" />
                )
              }
              error={unavailable}
            >
              {unavailable && (
                <Option value={namespace} disabled>
                  {namespace}
                </Option>
              )}
              {namespaces.map((n) => (
                <Option key={n} value={n}>
                  {n}
                </Option>
              ))}
            </SelectField>
            {noNamespaces && isError && (
              <Button type="button" size="sm" variant="outlined" loading={isFetching} onClick={() => void refetch()}>
                <T id="common.retry" />
              </Button>
            )}
            <TextField
              name="deadline"
              disabled={isSubmitting}
              label={<T id="newWorkflow.node.deadline" />}
              helperText={<T id="newWorkflow.deadlineHint" />}
            />
            {isPermissionDenied(error) && (
              <Alert role="alert" color="danger">
                <T id="common.actionPermissionDenied" />
              </Alert>
            )}
            <Submit loading={isSubmitting} disabled={noNamespaces || unavailable} />
          </Stack>
        </Form>
        <WorkflowPreview workflow={workflow} name={name} namespace={namespace} deadline={deadline} />
      </Box>
    </AppDialog>
  )
}

const WorkflowPreview = memo(function WorkflowPreview({
  workflow,
  ...values
}: WorkflowBasic & { workflow: WorkflowDocument }) {
  const yaml = dump(buildWorkflow(workflow, values), { noRefs: true })
  return (
    <Stack spacing={1} sx={{ minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Typography level="title-md">
          <T id="common.preview" />
        </Typography>
        <YAMLActions
          getValue={() => yaml}
          downloadName={isResourceName(values.name.trim()) ? values.name.trim() : 'workflow'}
        />
      </Box>
      <Box sx={{ flex: { md: 1 }, minHeight: 0, height: { xs: 'min(55dvh, 480px)', md: 'auto' } }}>
        <Suspense fallback={<Skeleton variant="rectangular" sx={{ height: '100%' }} />}>
          <YAMLEditor readOnly wrapLines data={yaml} />
        </Suspense>
      </Box>
    </Stack>
  )
})
