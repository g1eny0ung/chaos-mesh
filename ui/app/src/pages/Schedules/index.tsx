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
  useDeleteSchedules,
  useDeleteSchedulesUid,
  useGetSchedules,
  usePutSchedulesPauseUid,
  usePutSchedulesStartUid,
} from '@/openapi'
import type { DeleteSchedulesParams, TypesSchedule } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import AddIcon from '@mui/icons-material/Add'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined'
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutlineOutlined'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlineOutlined'
import { Box, Button, Checkbox, IconButton, Link, Option, Select, Typography } from '@mui/joy'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import DataTable from '@/components/DataTable'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import StatusLabel from '@/components/StatusLabel'
import i18n from '@/components/T'

import { transByKind } from '@/lib/byKind'
import DateTime, { format } from '@/lib/luxon'

type ScheduleAction = 'archive' | 'pause' | 'start'
const compactIconSx = { fontSize: 16 }

export default function Schedules() {
  const intl = useIntl()
  const navigate = useNavigate()
  const lang = useSystemStore((state) => state.lang)

  const { setAlert, setConfirm } = useComponentActions()

  const namespace = useNamespace()
  const [batch, setBatch] = useState<Record<uuid, boolean>>({})
  const [kindFilter, setKindFilter] = useState('all')

  const {
    data: schedules = [],
    isLoading: loading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetSchedules({ namespace }, resourceQueryOptions)
  const isEmpty = !loading && schedules.length === 0
  const scheduleKinds = Array.from(new Set(schedules.map((schedule) => schedule.kind).filter(Boolean)))
  const activeKindFilter = kindFilter === 'all' || scheduleKinds.includes(kindFilter) ? kindFilter : 'all'
  const filteredSchedules =
    activeKindFilter === 'all' ? schedules : schedules.filter((schedule) => schedule.kind === activeKindFilter)
  const visibleUids = filteredSchedules.flatMap((schedule) => (schedule.uid ? [schedule.uid] : []))
  const selectedUids = filteredSchedules.flatMap((schedule) =>
    schedule.uid && batch[schedule.uid] ? [schedule.uid] : [],
  )
  const selectedCount = selectedUids.length
  const { mutateAsync: deleteSchedulesByUUID } = useDeleteSchedulesUid()
  const { mutateAsync: deleteSchedules } = useDeleteSchedules()
  const { mutateAsync: pauseSchedules } = usePutSchedulesPauseUid()
  const { mutateAsync: startSchedules } = usePutSchedulesStartUid()

  const handleAction = (action: string, uuid?: uuid) => () => {
    let actionFunc
    let arg: { uid: string } | { params: DeleteSchedulesParams } | undefined
    const successAction = action === 'archiveMulti' ? 'archive' : action

    switch (action) {
      case 'archive':
        actionFunc = deleteSchedulesByUUID
        arg = { uid: uuid! }

        break
      case 'archiveMulti':
        actionFunc = deleteSchedules
        arg = { params: { uids: selectedUids.join(',') } }

        break
      case 'pause':
        actionFunc = pauseSchedules
        arg = { uid: uuid! }

        break
      case 'start':
        actionFunc = startSchedules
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

  const confirmScheduleAction = (action: ScheduleAction, schedule: TypesSchedule) => {
    const titleKey = action === 'archive' ? 'archives.single' : `common.${action}`
    const descriptionKey = action === 'archive' ? 'schedules.deleteDesc' : `experiments.${action}Desc`

    setConfirm({
      title: `${i18n(titleKey, intl)} ${schedule.name}`,
      description: i18n(descriptionKey, intl),
      handle: handleAction(action, schedule.uid),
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
      title: i18n('schedules.deleteMulti', intl),
      description: i18n('schedules.deleteDesc', intl),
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
        icon={<CalendarMonthOutlinedIcon />}
        title={i18n('schedules.title')}
        actions={
          <Button
            size="sm"
            color="primary"
            startDecorator={<AddIcon sx={compactIconSx} />}
            onClick={() => navigate('/schedules/new')}
          >
            {i18n('newS.title')}
          </Button>
        }
      />

      <PanelCard
        sx={[{ p: 0, gap: 0 }, isEmpty && !isError ? { flexGrow: 1 } : { minHeight: 360, overflow: 'hidden' }]}
      >
        {isError && (
          <LoadErrorAlert
            error={error}
            message={i18n('schedules.loadFailed')}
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
                totalCount={filteredSchedules.length}
                countMessages={{ selected: 'schedules.selectedCount', total: 'schedules.totalCount' }}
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
                  aria-label={i18n('schedules.typeFilter', intl)}
                  startDecorator={<FilterAltOutlinedIcon sx={compactIconSx} />}
                  onChange={(_, value) => handleKindFilterChange(value)}
                  sx={{ minWidth: 160 }}
                >
                  <Option value="all">{i18n('schedules.allTypes', intl)}</Option>
                  {scheduleKinds.map((kind) => (
                    <Option key={kind} value={kind}>
                      {transByKind(kind as any)}
                    </Option>
                  ))}
                </Select>
              </Box>
            </Box>

            <DataTable
              label={i18n('schedules.title', intl)}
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
                  <th>{i18n('schedules.type')}</th>
                  <th>{i18n('k8s.namespace')}</th>
                  <th>{i18n('common.status')}</th>
                  <th>{i18n('table.created')}</th>
                  <th style={{ width: '1%', paddingLeft: 20 }}>{i18n('common.operation')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSchedules.map((schedule) => (
                  <tr key={schedule.uid}>
                    <td>
                      <Checkbox
                        size="sm"
                        slotProps={{ input: { 'aria-label': schedule.name } }}
                        checked={batch[schedule.uid!] === true}
                        onChange={onCheckboxChange(schedule.uid!)}
                      />
                    </td>
                    <td>
                      <Link
                        component="button"
                        level="title-sm"
                        underline="hover"
                        onClick={() => navigate(`/schedules/${schedule.uid}`)}
                      >
                        {schedule.name}
                      </Link>
                      <Typography level="body-xs" color="neutral" noWrap title={schedule.uid}>
                        {schedule.uid}
                      </Typography>
                    </td>
                    <td>{transByKind(schedule.kind as any)}</td>
                    <td>{schedule.namespace}</td>
                    <td>
                      <StatusLabel status={schedule.status ?? 'unknown'} />
                    </td>
                    <td>
                      <Typography level="body-sm" title={format(schedule.created_at!)}>
                        {DateTime.fromISO(schedule.created_at!, { locale: lang }).toRelative()}
                      </Typography>
                    </td>
                    <td>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {schedule.status === 'paused' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="primary"
                            title={i18n('common.start', intl)}
                            onClick={() => confirmScheduleAction('start', schedule)}
                          >
                            <PlayCircleOutlineIcon sx={compactIconSx} />
                          </IconButton>
                        ) : schedule.status === 'running' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('common.pause', intl)}
                            onClick={() => confirmScheduleAction('pause', schedule)}
                          >
                            <PauseCircleOutlineIcon sx={compactIconSx} />
                          </IconButton>
                        ) : null}
                        <IconButton
                          size="sm"
                          variant="plain"
                          color="neutral"
                          title={i18n('archives.single', intl)}
                          onClick={() => confirmScheduleAction('archive', schedule)}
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
            <Typography>{i18n('schedules.notFound')}</Typography>
          </NotFound>
        ) : null}
      </PanelCard>
    </>
  )
}
