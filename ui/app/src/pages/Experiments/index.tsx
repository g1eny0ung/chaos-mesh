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
import { resourceQueryOptions } from '@/api/queryUtils'
import {
  useDeleteExperiments,
  useDeleteExperimentsUid,
  useGetExperiments,
  usePutExperimentsPauseUid,
  usePutExperimentsStartUid,
} from '@/openapi'
import type { DeleteExperimentsParams, TypesExperiment } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import AddIcon from '@mui/icons-material/Add'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined'
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutlineOutlined'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlineOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import { Box, Button, Checkbox, IconButton, Link, Option, Select, Tooltip, Typography } from '@mui/joy'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import DataTable from '@/components/DataTable'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import StatusLabel from '@/components/StatusLabel'
import i18n from '@/components/T'

import { transByKind } from '@/lib/byKind'
import DateTime, { format } from '@/lib/luxon'

type ExperimentAction = 'archive' | 'pause' | 'start'
const compactIconSx = { fontSize: 16 }

function experimentKindLabel(kind?: string) {
  if (!kind) return i18n('status.unknown')

  return transByKind(kind)
}

export default function Experiments() {
  const intl = useIntl()
  const navigate = useNavigate()
  const lang = useSystemStore((state) => state.lang)

  const { setAlert, setConfirm } = useComponentActions()

  const namespace = useNamespace()
  const [batch, setBatch] = useState<Record<uuid, boolean>>({})
  const [kindFilter, setKindFilter] = useState('all')

  const {
    data: experiments = [],
    isLoading: loading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetExperiments({ namespace }, resourceQueryOptions)
  const isEmpty = !loading && experiments.length === 0
  const experimentKinds = Array.from(new Set(experiments.map((experiment) => experiment.kind).filter(Boolean)))
  const activeKindFilter = kindFilter === 'all' || experimentKinds.includes(kindFilter) ? kindFilter : 'all'
  const filteredExperiments =
    activeKindFilter === 'all' ? experiments : experiments.filter((experiment) => experiment.kind === activeKindFilter)
  const visibleUids = filteredExperiments.flatMap((experiment) =>
    experiment.uid && experiment.status !== 'deleting' ? [experiment.uid] : [],
  )
  const selectedUids = filteredExperiments.flatMap((experiment) =>
    experiment.uid && experiment.status !== 'deleting' && batch[experiment.uid] ? [experiment.uid] : [],
  )
  const selectedCount = selectedUids.length
  const { mutateAsync: deleteExperimentsByUUID } = useDeleteExperimentsUid()
  const { mutateAsync: deleteExperiments } = useDeleteExperiments()
  const { mutateAsync: pauseExperiments } = usePutExperimentsPauseUid()
  const { mutateAsync: startExperiments } = usePutExperimentsStartUid()

  const handleAction = (action: string, uuid?: uuid) => () => {
    let actionFunc
    let arg: { uid: string } | { params: DeleteExperimentsParams } | undefined
    const successAction = action === 'archiveMulti' ? 'archive' : action

    switch (action) {
      case 'archive':
        actionFunc = deleteExperimentsByUUID
        arg = { uid: uuid! }

        break
      case 'archiveMulti':
        actionFunc = deleteExperiments
        arg = { params: { uids: selectedUids.join(',') } }

        break
      case 'pause':
        actionFunc = pauseExperiments
        arg = { uid: uuid! }

        break
      case 'start':
        actionFunc = startExperiments
        arg = { uid: uuid! }

        break
    }

    if (actionFunc) {
      actionFunc(arg as any)
        .then(() => {
          if (action === 'archiveMulti') {
            setBatch({})
          }

          setAlert({
            type: 'success',
            message: i18n(`confirm.success.${successAction}`, intl),
          })

          refetch()
        })
        .catch(console.error)
    }
  }

  const confirmExperimentAction = (action: ExperimentAction, experiment: TypesExperiment) => {
    const titleKey = action === 'archive' ? 'archives.single' : `common.${action}`

    setConfirm({
      title: `${i18n(titleKey, intl)} ${experiment.name}`,
      description: i18n(`experiments.${action === 'archive' ? 'delete' : action}Desc`, intl),
      handle: handleAction(action, experiment.uid),
    })
  }

  const handleBatchSelectAll = () => {
    setBatch((current) => {
      const next = { ...current }
      const selectVisible = !visibleUids.every((uid) => current[uid])

      visibleUids.forEach((uid) => {
        if (selectVisible) {
          next[uid] = true
        } else {
          delete next[uid]
        }
      })

      return next
    })
  }

  const handleBatchDelete = () =>
    setConfirm({
      title: i18n('experiments.deleteMulti', intl),
      description: i18n('experiments.deleteDesc', intl),
      handle: handleAction('archiveMulti'),
    })

  const onCheckboxChange = (uuid: uuid) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked

    setBatch((current) => {
      if (checked) {
        return { ...current, [uuid]: true }
      }

      const next = { ...current }
      delete next[uuid]

      return next
    })
  }

  const handleKindFilterChange = (value: string | null) => {
    setKindFilter(value ?? 'all')
    setBatch({})
  }

  return (
    <>
      <PageHeader
        icon={<ScienceOutlinedIcon />}
        title={i18n('experiments.title')}
        actions={
          <Button
            size="sm"
            color="primary"
            startDecorator={<AddIcon sx={compactIconSx} />}
            onClick={() => navigate('/experiments/new')}
          >
            {i18n('newE.create')}
          </Button>
        }
      />

      <PanelCard
        sx={[{ p: 0, gap: 0 }, isEmpty && !isError ? { flexGrow: 1 } : { minHeight: 360, overflow: 'hidden' }]}
      >
        {isError && (
          <LoadErrorAlert
            error={error}
            message={i18n('experiments.loadFailed')}
            onRetry={() => void refetch()}
            retrying={isFetching}
            sx={{ m: 2 }}
          />
        )}
        {loading ? (
          <Box sx={{ position: 'relative', minHeight: 360 }}>
            <LoadingOverlay contained />
          </Box>
        ) : !isEmpty ? (
          <Box sx={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column' }}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                minHeight: 48,
                px: 2,
                py: 1,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <SelectionSummary
                selectableCount={visibleUids.length}
                selectedCount={selectedCount}
                totalCount={filteredExperiments.length}
                countMessages={{ selected: 'experiments.selectedCount', total: 'experiments.totalCount' }}
                onSelectAll={handleBatchSelectAll}
              />

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {selectedCount > 0 && (
                  <Button
                    size="sm"
                    variant="plain"
                    color="neutral"
                    startDecorator={<ArchiveOutlinedIcon sx={compactIconSx} />}
                    onClick={handleBatchDelete}
                  >
                    {i18n('archives.single')}
                  </Button>
                )}
                <Select
                  size="sm"
                  variant="soft"
                  color="neutral"
                  value={activeKindFilter}
                  aria-label={i18n('experiments.typeFilter', intl)}
                  startDecorator={<FilterAltOutlinedIcon sx={compactIconSx} />}
                  onChange={(_, value) => handleKindFilterChange(value)}
                  sx={{ minWidth: 160 }}
                >
                  <Option value="all">{i18n('experiments.allTypes', intl)}</Option>
                  {experimentKinds.map((kind) => (
                    <Option key={kind} value={kind}>
                      {experimentKindLabel(kind)}
                    </Option>
                  ))}
                </Select>
              </Box>
            </Box>

            <DataTable
              label={i18n('experiments.title', intl)}
              scrollSx={{ maxHeight: 'calc(100dvh - 210px)' }}
              size="sm"
              sx={{
                '--TableCell-paddingX': '0.875rem',
                '--Table-headerUnderlineThickness': '1px',
                '& tbody td': { paddingBlock: '0.75rem', verticalAlign: 'middle' },
              }}
            >
              <thead>
                <tr>
                  <th style={{ width: 24 }} />
                  <th>{i18n('common.name')}</th>
                  <th>{i18n('experiments.type')}</th>
                  <th>{i18n('k8s.namespace')}</th>
                  <th>{i18n('common.status')}</th>
                  <th>{i18n('table.created')}</th>
                  <th style={{ width: '1%', paddingLeft: 20 }}>{i18n('common.operation')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredExperiments.map((experiment) => (
                  <tr key={experiment.uid}>
                    <td>
                      <Checkbox
                        size="sm"
                        aria-label={experiment.name}
                        checked={experiment.status !== 'deleting' && batch[experiment.uid!] === true}
                        disabled={experiment.status === 'deleting'}
                        onChange={onCheckboxChange(experiment.uid!)}
                      />
                    </td>
                    <td>
                      <Tooltip title={experiment.name} sx={{ maxWidth: 'min(24rem, 90vw)' }}>
                        <Link
                          component="button"
                          level="title-sm"
                          underline="hover"
                          sx={{
                            display: 'block',
                            maxWidth: '100%',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                            textOverflow: 'ellipsis',
                          }}
                          onClick={() => navigate(`/experiments/${experiment.uid}`)}
                        >
                          {experiment.name}
                        </Link>
                      </Tooltip>
                      <Typography level="body-xs" color="neutral" noWrap title={experiment.uid}>
                        {experiment.uid}
                      </Typography>
                    </td>
                    <td>
                      <ExperimentTypeBadge kind={experiment.kind} />
                    </td>
                    <td>{experiment.namespace}</td>
                    <td>
                      <StatusLabel status={experiment.status ?? 'unknown'} />
                    </td>
                    <td>
                      <Typography level="body-sm" title={format(experiment.created_at!)}>
                        {DateTime.fromISO(experiment.created_at!, { locale: lang }).toRelative()}
                      </Typography>
                    </td>
                    <td>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {experiment.status === 'paused' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="primary"
                            title={i18n('common.start', intl)}
                            onClick={() => confirmExperimentAction('start', experiment)}
                          >
                            <PlayCircleOutlineIcon sx={compactIconSx} />
                          </IconButton>
                        ) : experiment.status === 'running' || experiment.status === 'injecting' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('common.pause', intl)}
                            onClick={() => confirmExperimentAction('pause', experiment)}
                          >
                            <PauseCircleOutlineIcon sx={compactIconSx} />
                          </IconButton>
                        ) : null}
                        {experiment.status !== 'deleting' && (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('archives.single', intl)}
                            onClick={() => confirmExperimentAction('archive', experiment)}
                          >
                            <ArchiveOutlinedIcon sx={compactIconSx} />
                          </IconButton>
                        )}
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Box>
        ) : !isError ? (
          <NotFound illustrated>
            <Typography>{i18n('experiments.notFound')}</Typography>
          </NotFound>
        ) : null}
      </PanelCard>
    </>
  )
}
