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
import { getWorkflowsUid, useDeleteWorkflowsUid, useGetWorkflows, usePostWorkflows } from '@/openapi'
import type { CoreWorkflowMeta } from '@/openapi/index.schemas'
import { showActionPermissionError } from '@/reactQueryClient'
import { useComponentActions } from '@/zustand/component'
import { useSettingStore } from '@/zustand/setting'
import { useSystemStore } from '@/zustand/system'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import AddIcon from '@mui/icons-material/Add'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import ReplayIcon from '@mui/icons-material/Replay'
import { Box, Button, Checkbox, IconButton, Link, Typography } from '@mui/joy'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'
import { v4 as uuidv4 } from 'uuid'

import DataTable from '@/components/DataTable'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import filterByName from '@/components/DataTable/filterByName'
import { selectionTableStyles } from '@/components/DataTable/selectionLayout'
import ListTimestamp from '@/components/ListTimestamp'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import StatusLabel from '@/components/StatusLabel'
import i18n, { T } from '@/components/T'

import { comparator } from '@/lib/luxon'

const compactIconSx = { fontSize: 16 }

function transformWorkflows(data: CoreWorkflowMeta[]) {
  return [...data].sort((a, b) => comparator(b.created_at!, a.created_at!))
}

export default function Workflows() {
  const navigate = useNavigate()
  const intl = useIntl()
  const lang = useSystemStore((state) => state.lang)
  const eventTimeFormat = useSettingStore((state) => state.eventTimeFormat)

  const namespace = useNamespace()
  const [nameQuery, setNameQuery] = useState('')
  const [selectedUids, setSelectedUids] = useState<Set<string>>(() => new Set())

  const { setAlert, setConfirm } = useComponentActions()

  const {
    data: workflows = [],
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetWorkflows(
    { namespace },
    {
      query: {
        ...resourceQueryOptions.query,
        select: transformWorkflows,
      },
    },
  )
  const isEmpty = !isLoading && workflows.length === 0
  const filteredWorkflows = filterByName(workflows, nameQuery)
  const selectableUids = filteredWorkflows.flatMap(({ uid }) => (uid ? [uid] : []))
  const selectedVisibleUids = selectableUids.filter((uid) => selectedUids.has(uid))
  const { mutateAsync: deleteWorkflows } = useDeleteWorkflowsUid({
    mutation: { meta: { permissionErrorToast: false } },
  })
  const { mutateAsync: createWorkflows } = usePostWorkflows()

  const selectWorkflow = (uid: string | undefined, checked: boolean) => {
    if (!uid) return

    setSelectedUids((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(uid)
      } else {
        next.delete(uid)
      }
      return next
    })
  }

  const archiveWorkflows = async (uids: string[]) => {
    const results = await Promise.allSettled(uids.map((uid) => deleteWorkflows({ uid })))
    const archived = new Set(uids.filter((_, index) => results[index].status === 'fulfilled'))

    setSelectedUids((current) => new Set([...current].filter((uid) => !archived.has(uid))))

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

  const handleArchive = (workflow: CoreWorkflowMeta) =>
    setConfirm({
      title: `${i18n('archives.single', intl)} ${workflow.name}`,
      description: i18n('workflows.deleteDesc', intl),
      handle: () => archiveWorkflows([workflow.uid!]),
    })

  const handleBatchArchive = () =>
    setConfirm({
      title: i18n('workflows.deleteMulti', intl),
      description: i18n('workflows.deleteMultiDesc', intl),
      handle: () => archiveWorkflows(selectedVisibleUids),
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
        createWorkflows({
          data: {
            apiVersion: 'chaos-mesh.org/v1alpha1',
            kind: 'Workflow',
            metadata: {
              ...kube_object!.metadata,
              name: `${name}-${uuidv4()}`,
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
        icon={<AccountTreeOutlinedIcon />}
        title={i18n('workflows.title', intl)}
        actions={
          <Button
            size="sm"
            color="primary"
            startDecorator={<AddIcon sx={compactIconSx} />}
            onClick={() => navigate('/workflows/new')}
          >
            <T id="newW.title" />
          </Button>
        }
      />

      <PanelCard
        sx={[{ p: 0, gap: 0 }, isEmpty && !isError ? { flexGrow: 1 } : { minHeight: 360, overflow: 'hidden' }]}
      >
        {isError && (
          <LoadErrorAlert
            error={error}
            message={i18n('workflows.loadFailed', intl)}
            onRetry={() => void refetch()}
            retrying={isFetching}
            sx={{ m: 2 }}
          />
        )}
        {isLoading ? (
          <Box sx={{ position: 'relative', minHeight: 360 }}>
            <LoadingOverlay contained />
          </Box>
        ) : !isEmpty ? (
          <Box sx={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column' }}>
            <ResourceListToolbar
              query={nameQuery}
              onQueryChange={(value) => {
                setNameQuery(value)
                setSelectedUids(new Set())
              }}
            >
              <SelectionSummary
                selectableCount={selectableUids.length}
                selectedCount={selectedVisibleUids.length}
                totalCount={filteredWorkflows.length}
                countMessages={{ selected: 'workflows.selectedCount', total: 'workflows.totalCount' }}
                onSelectAll={(checked) => setSelectedUids(new Set(checked ? selectableUids : []))}
              />
              {selectedVisibleUids.length > 0 && (
                <Button
                  size="sm"
                  variant="plain"
                  color="neutral"
                  startDecorator={<ArchiveOutlinedIcon sx={compactIconSx} />}
                  onClick={handleBatchArchive}
                >
                  {i18n('archives.single', intl)}
                </Button>
              )}
            </ResourceListToolbar>

            <DataTable
              label={i18n('workflows.title', intl)}
              scrollSx={{ maxHeight: 'calc(100dvh - 210px)' }}
              size="sm"
              sx={{
                ...selectionTableStyles,
                '--Table-headerUnderlineThickness': '1px',
                '& tbody td': { paddingBlock: '0.75rem', verticalAlign: 'middle' },
              }}
            >
              <thead>
                <tr>
                  <th />
                  <th>{i18n('common.name', intl)}</th>
                  <th>{i18n('k8s.namespace', intl)}</th>
                  <th scope="col" style={{ width: 150 }}>
                    {i18n('common.status', intl)}
                  </th>
                  <th scope="col">{i18n('workflows.startTime', intl)}</th>
                  <th scope="col">{i18n('workflows.endTime', intl)}</th>
                  <th style={{ width: '1%', paddingLeft: 20 }}>{i18n('common.operation', intl)}</th>
                </tr>
              </thead>
              <tbody>
                {filteredWorkflows.map((workflow) => (
                  <tr key={workflow.uid ?? workflow.id}>
                    <td>
                      <Checkbox
                        size="sm"
                        slotProps={{
                          input: { 'aria-label': workflow.name || workflow.uid || i18n('workflows.single', intl) },
                        }}
                        checked={!!workflow.uid && selectedUids.has(workflow.uid)}
                        disabled={!workflow.uid}
                        onChange={(event) => selectWorkflow(workflow.uid, event.target.checked)}
                      />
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
                      <StatusLabel status={workflow.status ?? 'unknown'} />
                    </td>
                    <td>{renderTime(workflow.created_at)}</td>
                    <td>{renderTime(workflow.end_time)}</td>
                    <td>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {workflow.status === 'finished' && (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('workflows.rerun', intl)}
                            onClick={() => handleReRun(workflow.uid!)}
                          >
                            <ReplayIcon sx={compactIconSx} />
                          </IconButton>
                        )}
                        <IconButton
                          size="sm"
                          variant="plain"
                          color="neutral"
                          title={i18n('archives.single', intl)}
                          onClick={() => handleArchive(workflow)}
                        >
                          <ArchiveOutlinedIcon sx={compactIconSx} />
                        </IconButton>
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Box>
        ) : !isError ? (
          <NotFound illustrated>
            <Typography>{i18n('workflows.notFound', intl)}</Typography>
          </NotFound>
        ) : null}
      </PanelCard>
    </>
  )
}
