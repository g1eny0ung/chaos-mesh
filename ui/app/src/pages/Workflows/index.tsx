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
import { isPermissionDenied, resourceQueryOptions } from '@/api/queryUtils'
import { useReadAccess } from '@/api/readAccess'
import { getWorkflowsUid, useDeleteWorkflowsUid, useGetWorkflows, usePostWorkflows } from '@/openapi'
import type { CoreWorkflowMeta } from '@/openapi/index.schemas'
import { showActionPermissionError } from '@/reactQueryClient'
import { useComponentActions } from '@/zustand/component'
import { useSettingStore } from '@/zustand/setting'
import { useSystemStore } from '@/zustand/system'
import { Box, Button, Checkbox, IconButton, Link, Typography } from '@mui/joy'
import { ArchiveIcon, PlusIcon, RotateCcwIcon, WorkflowIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'
import { v4 as uuidv4 } from 'uuid'

import DataTable from '@/components/DataTable'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import SortButton from '@/components/DataTable/SortButton'
import {
  resourceListCard,
  resourceListPlaceholder,
  resourceListScroll,
  selectionTableStyles,
} from '@/components/DataTable/selectionLayout'
import useResourceFilters from '@/components/DataTable/useResourceFilters'
import ListTimestamp from '@/components/ListTimestamp'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import { workflowRunMetadata } from '@/components/NewWorkflowNext/utils/metadata'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import ReadError from '@/components/ReadError'
import StatusLabel from '@/components/StatusLabel'
import i18n, { T } from '@/components/T'

const columns = [
  { id: 'name', label: 'common.name' },
  { id: 'namespace', label: 'k8s.namespace' },
  { id: 'status', label: 'common.status' },
  { id: 'created_at', label: 'workflows.startTime' },
  { id: 'end_time', label: 'workflows.endTime' },
] as const

type WorkflowSort = { field: (typeof columns)[number]['id']; order: 'asc' | 'desc' }

function sortWorkflows(rows: CoreWorkflowMeta[], { field, order }: WorkflowSort) {
  const time = field === 'created_at' || field === 'end_time'
  return [...rows].sort((a, b) => {
    const left = a[field]
    const right = b[field]
    const missingLeft = !left || (time && left.startsWith('0001-01-01'))
    const missingRight = !right || (time && right.startsWith('0001-01-01'))
    if (missingLeft || missingRight) return Number(missingLeft) - Number(missingRight)

    const diff = time ? Date.parse(left) - Date.parse(right) : left.localeCompare(right)
    return order === 'asc' ? diff : -diff
  })
}

export default function Workflows() {
  const navigate = useNavigate()
  const intl = useIntl()
  const lang = useSystemStore((state) => state.lang)
  const eventTimeFormat = useSettingStore((state) => state.eventTimeFormat)

  const namespace = useNamespace()
  const access = useReadAccess()
  const canRead = access.workflow && !access.error

  const { setAlert, setConfirm } = useComponentActions()

  const {
    data: workflows = [],
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetWorkflows({ namespace }, { query: { ...resourceQueryOptions.query, enabled: canRead } })
  const {
    filtered: filteredWorkflows,
    toolbarProps,
    selection,
    showEmptyState,
  } = useResourceFilters('workflows', workflows)
  const [sort, setSort] = useState<WorkflowSort>({ field: 'created_at', order: 'desc' })
  const sortedWorkflows = useMemo(() => sortWorkflows(filteredWorkflows, sort), [filteredWorkflows, sort])
  const isEmpty = canRead && !isError && !isLoading && showEmptyState
  const { selectedUids } = selection
  const { mutateAsync: deleteWorkflows } = useDeleteWorkflowsUid({
    mutation: { meta: { permissionErrorToast: false } },
  })
  const { mutateAsync: createWorkflows } = usePostWorkflows()

  const archiveWorkflows = async (uids: string[]) => {
    const results = await Promise.allSettled(uids.map((uid) => deleteWorkflows({ uid })))
    selection.remove(uids.filter((_, index) => results[index].status === 'fulfilled'))

    const failures = results.filter((result) => result.status === 'rejected')
    const denied = failures.filter(({ reason }) => isPermissionDenied(reason)).length
    if (failures.length === 0) {
      setAlert({ type: 'success', message: i18n('confirm.success.archive', intl) })
    } else if (denied === 1 && uids.length === 1) {
      setAlert({ type: 'error', message: i18n('workflows.archivePermissionDenied', intl) })
    } else if (uids.length > 1) {
      const id = denied > 0 ? 'workflows.archiveFailedWithPermissionDenied' : 'workflows.archiveFailed'
      setAlert({ type: 'error', message: intl.formatMessage({ id }, { count: failures.length, denied }) })
    }
    await refetch()
  }

  const handleArchive = (workflow?: CoreWorkflowMeta) =>
    setConfirm({
      title: workflow ? `${i18n('archives.single', intl)} ${workflow.name}` : i18n('workflows.deleteMulti', intl),
      description: i18n('common.archiveDesc', intl),
      handle: () => archiveWorkflows(workflow ? [workflow.uid!] : selectedUids),
    })

  const handleReRun = async (uid: uuid) => {
    const workflow = await getWorkflowsUid(uid).catch((error: unknown) => {
      showActionPermissionError(error)
    })
    if (!workflow) return

    const { name, kube_object } = workflow
    setConfirm({
      title: intl.formatMessage({ id: 'workflows.rerunTitle' }, { name }),
      description: i18n('workflows.rerunDesc', intl),
      handle: () => {
        // The Workflow name is also a label value on its nodes.
        const suffix = '-' + uuidv4()
        const prefix = name!.slice(0, 63 - suffix.length).replace(/[.-]+$/, '')
        createWorkflows({
          data: {
            apiVersion: 'chaos-mesh.org/v1alpha1',
            kind: 'Workflow',
            metadata: {
              ...workflowRunMetadata(kube_object!.metadata, 'rerun'),
              name: prefix + suffix,
            },
            spec: kube_object!.spec,
          } as any,
        })
          .then(() => {
            setAlert({
              type: 'success',
              message: i18n('confirm.success.create', intl),
            })

            refetch()
          })
          .catch(console.error)
      },
    })
  }

  const renderTime = (timestamp?: string) => (
    <Typography component="span" level="body-sm">
      <ListTimestamp timestamp={timestamp} locale={lang} mode={eventTimeFormat} fallback="—" />
    </Typography>
  )

  return (
    <>
      <PageHeader
        icon={<WorkflowIcon />}
        title={i18n('workflows.title', intl)}
        actions={
          <Button size="sm" color="primary" startDecorator={<PlusIcon />} onClick={() => navigate('/workflows/new')}>
            <T id="newWorkflow.title" />
          </Button>
        }
      />

      <PanelCard sx={[resourceListCard, isEmpty && { flexGrow: 1 }]}>
        {access.error || (access.ready && !canRead) ? (
          <Box sx={{ m: 2 }}>
            <ReadError error={access.error} denied={!access.error} />
          </Box>
        ) : !access.ready || isLoading ? (
          <Box sx={resourceListPlaceholder}>
            <LoadingOverlay contained />
          </Box>
        ) : isError ? (
          <LoadErrorAlert
            error={error}
            message={i18n('workflows.loadFailed', intl)}
            onRetry={() => void refetch()}
            retrying={isFetching}
            sx={{ m: 2 }}
          />
        ) : !isEmpty ? (
          <div>
            <ResourceListToolbar {...toolbarProps}>
              <SelectionSummary {...selection.summaryProps} totalMessage="workflows.totalCount" />
              {selectedUids.length > 0 && (
                <Button
                  size="sm"
                  variant="plain"
                  color="neutral"
                  startDecorator={<ArchiveIcon />}
                  onClick={() => handleArchive()}
                >
                  {i18n('archives.single', intl)}
                </Button>
              )}
            </ResourceListToolbar>

            <DataTable
              label={i18n('workflows.title', intl)}
              scrollSx={resourceListScroll}
              size="sm"
              sx={selectionTableStyles}
            >
              <thead>
                <tr>
                  <th />
                  {columns.map(({ id, label }) => {
                    const order = sort.field === id ? sort.order : undefined
                    return (
                      <th
                        key={id}
                        scope="col"
                        style={id === 'status' ? { width: 150 } : undefined}
                        aria-sort={order && (order === 'asc' ? 'ascending' : 'descending')}
                      >
                        <SortButton
                          order={order}
                          onClick={() => setSort({ field: id, order: order === 'asc' ? 'desc' : 'asc' })}
                        >
                          {i18n(label, intl)}
                        </SortButton>
                      </th>
                    )
                  })}
                  <th style={{ width: '1%', paddingLeft: 20, verticalAlign: 'middle' }}>
                    {i18n('common.operation', intl)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedWorkflows.map((workflow) => (
                  <tr key={workflow.uid ?? workflow.id}>
                    <td>
                      <Checkbox size="sm" {...selection.checkboxProps(workflow)} />
                    </td>
                    <td>
                      <Link
                        component="button"
                        level="title-sm"
                        underline="hover"
                        onClick={() => navigate(`/workflows/${workflow.uid}`)}
                      >
                        {workflow.name}
                      </Link>
                      <Typography level="body-xs" color="neutral" noWrap title={workflow.uid}>
                        {workflow.uid}
                      </Typography>
                    </td>
                    <td>{workflow.namespace}</td>
                    <td>
                      <StatusLabel status={workflow.status} />
                    </td>
                    <td>{renderTime(workflow.created_at)}</td>
                    <td>{renderTime(workflow.end_time)}</td>
                    <td>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {(workflow.status === 'finished' || workflow.status === 'failed') && (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('workflows.rerun', intl)}
                            onClick={() => handleReRun(workflow.uid!)}
                          >
                            <RotateCcwIcon size={16} />
                          </IconButton>
                        )}
                        <IconButton
                          size="sm"
                          variant="plain"
                          color="neutral"
                          title={i18n('archives.single', intl)}
                          onClick={() => handleArchive(workflow)}
                        >
                          <ArchiveIcon size={16} />
                        </IconButton>
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : (
          <NotFound illustrated>
            <Typography>{i18n('workflows.notFound', intl)}</Typography>
          </NotFound>
        )}
      </PanelCard>
    </>
  )
}
