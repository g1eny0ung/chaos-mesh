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
import { resourceDetailRefetchInterval, resourceQueryOptions } from '@/api/queryUtils'
import { useDeleteWorkflowsUid, useGetEventsWorkflowUid, useGetWorkflowsUid } from '@/openapi'
import type { CoreWorkflowDetail, V1alpha1WorkflowSpec } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import { Box, Button, Stack } from '@mui/joy'
import * as yaml from 'js-yaml'
import { lazy, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import AppDialog from '@/components/AppDialog'
import EventsTimeline from '@/components/EventsTimeline'
import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import NodeConfiguration from '@/components/ObjectConfiguration/Node'
import PanelCard from '@/components/PanelCard'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import SectionHeader from '@/components/ResourceDetailContent/SectionHeader'
import i18n from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'
import YAMLActions from '@/components/YAMLEditor/Actions'

import WorkflowTopology from './WorkflowTopology'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

function transformWorkflow(data: CoreWorkflowDetail) {
  // TODO: remove noise in API
  data.kube_object!.metadata!.annotations &&
    delete data.kube_object!.metadata!.annotations['kubectl.kubernetes.io/last-applied-configuration']

  return data
}

export default function Single() {
  const intl = useIntl()
  const navigate = useNavigate()
  const { uuid } = useParams()
  const { setAlert, setConfirm } = useComponentActions()

  const [selectedName, setSelectedName] = useState<string>()
  const workflowEditor = useRef<YAMLEditorHandle>(null)
  const nodeEditor = useRef<YAMLEditorHandle>(null)
  const {
    data: workflow,
    isSuccess,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetWorkflowsUid(uuid!, {
    query: { ...resourceQueryOptions.query, select: transformWorkflow, refetchInterval: resourceDetailRefetchInterval },
  })
  const events = useGetEventsWorkflowUid(
    uuid!,
    { limit: 999, namespace: workflow?.namespace },
    { query: { ...resourceQueryOptions.query, enabled: isSuccess, refetchInterval: resourceDetailRefetchInterval } },
  )
  const { mutateAsync: deleteWorkflows } = useDeleteWorkflowsUid({
    mutation: { meta: { permissionErrorToast: 'workflows.archivePermissionDenied' } },
  })

  const workflowLabel = i18n('workflows.single', intl)
  const spec = workflow?.kube_object?.spec as V1alpha1WorkflowSpec | undefined
  const selected = selectedName ? spec?.templates?.find((template) => template.name === selectedName) : undefined
  const workflowYAML =
    workflow &&
    yaml.dump({
      apiVersion: 'chaos-mesh.org/v1alpha1',
      kind: 'Workflow',
      ...workflow.kube_object,
    })
  const nodeYAML = selected && yaml.dump(selected)

  const handleArchive = () =>
    setConfirm({
      title: `${i18n('archives.single', intl)} ${workflow?.name}`,
      description: i18n('workflows.deleteDesc', intl),
      handle: () => {
        deleteWorkflows({ uid: uuid! })
          .then(() => {
            setAlert({ type: 'success', message: i18n('confirm.success.archive', intl) })
            navigate('/workflows')
          })
          .catch(console.error)
      },
    })

  if (isError && !workflow) {
    return (
      <>
        <HeadTitle title={workflowLabel} />
        <LoadErrorAlert
          error={error}
          message={i18n('workflows.loadFailed', intl)}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      </>
    )
  }

  return (
    <>
      <HeadTitle title={workflow?.name ? `${workflowLabel} ${workflow.name}` : workflowLabel} />
      <Stack
        spacing={2}
        sx={{
          transformOrigin: '0 0',
          '@media (prefers-reduced-motion: no-preference)': { animation: 'workflow-detail-in 300ms ease-out' },
          '@keyframes workflow-detail-in': {
            from: { opacity: 0, transform: 'scale(0.9)' },
            to: { opacity: 1, transform: 'scale(1)' },
          },
        }}
      >
        <ResourceDetailHeader
          kind="Workflow"
          title={workflow?.name ?? workflowLabel}
          status={workflow ? (workflow.status ?? 'unknown') : undefined}
        >
          <Button
            size="sm"
            variant="soft"
            color="neutral"
            startDecorator={<ArchiveOutlinedIcon sx={{ fontSize: 16 }} />}
            disabled={!workflow}
            onClick={handleArchive}
          >
            {i18n('archives.single')}
          </Button>
        </ResourceDetailHeader>
        <WorkflowTopology key={uuid} spec={spec} runtimeNodes={workflow?.topology?.nodes} onSelect={setSelectedName} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          {events.isError ? (
            <Box>
              <LoadErrorAlert
                error={events.error}
                message={i18n('events.loadFailed', intl)}
                onRetry={() => void events.refetch()}
                retrying={events.isFetching}
              />
            </Box>
          ) : (
            <PanelCard sx={{ height: { xs: 320, lg: 600 } }}>
              <SectionHeader title={i18n('events.title')} />
              <EventsTimeline events={events.data} />
            </PanelCard>
          )}
          <PanelCard sx={{ height: { xs: 480, lg: 600 }, overflow: 'hidden' }}>
            {workflow && (
              <>
                <SectionHeader title={i18n('common.definition')}>
                  <YAMLActions
                    getValue={() => workflowEditor.current?.getValue() ?? workflowYAML ?? ''}
                    downloadName={workflow.name ?? 'workflow'}
                  />
                </SectionHeader>
                <Box sx={{ flex: 1, minHeight: 0 }}>
                  <YAMLEditor ref={workflowEditor} data={workflowYAML} />
                </Box>
              </>
            )}
          </PanelCard>
        </Box>
      </Stack>

      <AppDialog
        open={Boolean(selected)}
        title={selected?.name}
        onClose={() => setSelectedName(undefined)}
        modalDialogProps={{ sx: { width: { xs: '90vw', lg: '70vw' }, height: '90dvh' } }}
      >
        {selected && (
          <Box
            sx={{
              display: 'grid',
              flex: 1,
              minHeight: 0,
              gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' },
              gridTemplateRows: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'minmax(0, 1fr)' },
              gap: 2,
            }}
          >
            <Box sx={{ overflow: 'auto' }}>
              <NodeConfiguration template={selected} />
            </Box>
            <Stack spacing={1} sx={{ minWidth: 0, minHeight: 0 }}>
              <YAMLActions getValue={() => nodeEditor.current?.getValue() ?? nodeYAML ?? ''} />
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <YAMLEditor ref={nodeEditor} data={nodeYAML} />
              </Box>
            </Stack>
          </Box>
        )}
      </AppDialog>
    </>
  )
}
