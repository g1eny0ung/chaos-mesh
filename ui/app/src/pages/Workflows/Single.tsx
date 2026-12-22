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
import { isNotFound, resourceDetailRefetchInterval, resourceQueryOptions } from '@/api/queryUtils'
import { useDeleteWorkflowsUid, useGetEventsWorkflowUid, useGetWorkflowsUid } from '@/openapi'
import type { CoreWorkflowDetail } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { Alert, Button } from '@mui/joy'
import { ArchiveIcon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import ReadError from '@/components/ReadError'
import ResourceDetailContent, { ResourceDetailPage } from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n, { T } from '@/components/T'

import ScheduleWorkflow from './ScheduleWorkflow'
import WorkflowTopology from './WorkflowTopology'

function transformWorkflow(data: CoreWorkflowDetail) {
  if (!data.kube_object) return data

  const definition = { apiVersion: 'chaos-mesh.org/v1alpha1', kind: 'Workflow', ...data.kube_object }
  const { metadata } = definition
  const annotation = 'kubectl.kubernetes.io/last-applied-configuration'
  if (metadata?.annotations?.[annotation]) {
    const annotations = { ...metadata.annotations }
    delete annotations[annotation]
    definition.metadata = { ...metadata, annotations }
  }
  return { ...data, kube_object: definition }
}

export default function Single() {
  const intl = useIntl()
  const navigate = useNavigate()
  const { uuid } = useParams()
  const { setAlert, setConfirm } = useComponentActions()

  const [hideSidebar, setHideSidebar] = useState(false)
  const {
    data: workflow,
    isPending,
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
    {
      query: {
        ...resourceQueryOptions.query,
        enabled: !isError && !!workflow?.namespace,
        refetchInterval: resourceDetailRefetchInterval,
      },
    },
  )
  const { mutateAsync: deleteWorkflows } = useDeleteWorkflowsUid({
    mutation: { meta: { permissionErrorToast: 'workflows.archivePermissionDenied' } },
  })

  const workflowLabel = i18n('workflows.single', intl)
  const handleArchive = () =>
    setConfirm({
      title: `${i18n('archives.single', intl)} ${workflow?.name}`,
      description: i18n('common.archiveDesc', intl),
      handle: () => {
        deleteWorkflows({ uid: uuid! })
          .then(() => {
            setAlert({ type: 'success', message: i18n('confirm.success.archive', intl) })
            navigate('/workflows')
          })
          .catch(console.error)
      },
    })

  if (isPending) return <LoadingOverlay />
  if (isNotFound(error)) return <ReadError error={error} />

  if (isError) {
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
      <HeadTitle title={workflow.name ? `${workflowLabel} ${workflow.name}` : workflowLabel} />
      <ResourceDetailPage>
        <ResourceDetailHeader
          kind="Workflow"
          title={workflow.name ?? workflowLabel}
          status={workflow.status ?? 'unknown'}
        >
          <ScheduleWorkflow key={uuid} workflow={workflow} />
          <Button size="sm" variant="soft" color="neutral" startDecorator={<ArchiveIcon />} onClick={handleArchive}>
            {i18n('archives.single')}
          </Button>
        </ResourceDetailHeader>
        <ResourceDetailContent
          key={uuid}
          information={
            <ResourceOverview type="workflow" resource={workflow}>
              {workflow.topology?.forbidden ? (
                <Alert color="warning" variant="soft">
                  <T id="common.topologyDenied" />
                </Alert>
              ) : (
                <WorkflowTopology
                  workflow={workflow}
                  events={events.isSuccess ? (events.data ?? []) : undefined}
                  expanded={hideSidebar}
                  onToggle={() => setHideSidebar(!hideSidebar)}
                />
              )}
            </ResourceOverview>
          }
          definition={workflow.kube_object}
          name={workflow.name ?? 'workflow'}
          eventsQuery={events}
          hideSidebar={!workflow.topology?.forbidden && hideSidebar}
        />
      </ResourceDetailPage>
    </>
  )
}
