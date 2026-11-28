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
import {
  useDeleteArchives,
  useDeleteArchivesSchedules,
  useDeleteArchivesSchedulesUid,
  useDeleteArchivesUid,
  useDeleteArchivesWorkflows,
  useDeleteArchivesWorkflowsUid,
  useGetArchives,
  useGetArchivesSchedules,
  useGetArchivesWorkflows,
} from '@/openapi'
import type { TypesArchive } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  IconButton,
  Link,
  Option,
  Select,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Typography,
} from '@mui/joy'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useSearchParams } from 'react-router'

import DataTable from '@/components/DataTable'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import { transByKind } from '@/lib/byKind'
import { format, toRelative } from '@/lib/luxon'

import { type ArchiveKind, archiveKindTitles, getArchiveKind } from './kind'

const compactIconSx = { fontSize: 16 }
const archiveKinds = Object.keys(archiveKindTitles) as ArchiveKind[]

function archiveTypeLabel(kind: string) {
  return transByKind(kind as Parameters<typeof transByKind>[0])
}

function ArchiveList({ kind }: { kind: ArchiveKind }) {
  const intl = useIntl()
  const lang = useSystemStore((state) => state.lang)
  const { setAlert, setConfirm } = useComponentActions()
  const namespace = useNamespace()
  const [typeFilter, setTypeFilter] = useState('all')
  const [selection, setSelection] = useState<Set<string>>(() => new Set())

  const experiments = useGetArchives({ namespace }, { query: { enabled: kind === 'experiment' } })
  const schedules = useGetArchivesSchedules({ namespace }, { query: { enabled: kind === 'schedule' } })
  const workflows = useGetArchivesWorkflows({ namespace }, { query: { enabled: kind === 'workflow' } })
  const {
    data: archives = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = {
    experiment: experiments,
    schedule: schedules,
    workflow: workflows,
  }[kind]

  const deleteExperiment = useDeleteArchivesUid()
  const deleteSchedule = useDeleteArchivesSchedulesUid()
  const deleteWorkflow = useDeleteArchivesWorkflowsUid()
  const deleteExperiments = useDeleteArchives()
  const deleteSchedules = useDeleteArchivesSchedules()
  const deleteWorkflows = useDeleteArchivesWorkflows()
  const deleteOne = { experiment: deleteExperiment, schedule: deleteSchedule, workflow: deleteWorkflow }[kind]
  const deleteMany = { experiment: deleteExperiments, schedule: deleteSchedules, workflow: deleteWorkflows }[kind]

  const showType = kind === 'experiment'
  const types = [...new Set(archives.flatMap((archive) => (archive.kind ? [archive.kind] : [])))]
  const activeType = types.includes(typeFilter) ? typeFilter : 'all'
  const visibleArchives = activeType === 'all' ? archives : archives.filter((archive) => archive.kind === activeType)
  const visibleUids = visibleArchives.map((archive) => archive.uid!)
  const selectedUids = visibleUids.filter((uid) => selection.has(uid))

  const deleteArchives = async (uids: string[], batch: boolean) => {
    if (batch) {
      await deleteMany.mutateAsync({ params: { uids: uids.join(',') } })
    } else {
      await deleteOne.mutateAsync({ uid: uids[0] })
    }

    await refetch()
    setSelection((current) => {
      const next = new Set(current)
      uids.forEach((uid) => next.delete(uid))
      return next
    })
    setAlert({
      type: 'success',
      message: i18n(batch ? 'confirm.success.deleteMulti' : 'confirm.success.delete', intl),
    })
  }

  const confirmDelete = (archive?: TypesArchive) =>
    setConfirm({
      title: archive ? `${i18n('common.delete', intl)} ${archive.name}` : i18n('archives.deleteMulti', intl),
      description: i18n('archives.deleteDesc', intl),
      handle: () => deleteArchives(archive ? [archive.uid!] : selectedUids, !archive),
    })

  if (isLoading) {
    return (
      <Box sx={{ position: 'relative', minHeight: 360 }}>
        <LoadingOverlay contained />
      </Box>
    )
  }

  if (isError && archives.length === 0) {
    return (
      <Alert
        color="danger"
        variant="soft"
        sx={{ m: 2 }}
        endDecorator={
          <Button size="sm" color="danger" variant="soft" disabled={isFetching} onClick={() => void refetch()}>
            {i18n('common.retry', intl)}
          </Button>
        }
      >
        {i18n('archives.loadFailed', intl)}
      </Alert>
    )
  }

  if (archives.length === 0) {
    return (
      <NotFound sx={{ minHeight: 360, textAlign: 'center' }}>
        <Typography level="body-sm" color="neutral">
          {i18n('archives.notFound', intl)}
        </Typography>
      </NotFound>
    )
  }

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          minHeight: 48,
          px: 2,
          py: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <SelectionSummary
            selectableCount={visibleUids.length}
            selectedCount={selectedUids.length}
            totalCount={visibleArchives.length}
            countMessages={{ selected: 'archives.selectedCount', total: 'archives.totalCount' }}
            onSelectAll={(checked) => setSelection(new Set(checked ? visibleUids : []))}
          />
          {selectedUids.length > 0 && (
            <Button
              size="sm"
              variant="plain"
              color="danger"
              startDecorator={<DeleteOutlinedIcon sx={compactIconSx} />}
              onClick={() => confirmDelete()}
            >
              {i18n('common.delete', intl)}
            </Button>
          )}
        </Box>

        {showType && (
          <Select
            size="sm"
            variant="soft"
            color="neutral"
            value={activeType}
            aria-label={i18n('experiments.typeFilter', intl)}
            startDecorator={<FilterAltOutlinedIcon sx={compactIconSx} />}
            onChange={(_, value) => {
              setTypeFilter(value ?? 'all')
              setSelection(new Set())
            }}
            sx={{ minWidth: 144 }}
          >
            <Option value="all">{i18n('experiments.allTypes', intl)}</Option>
            {types.map((type) => (
              <Option key={type} value={type}>
                {archiveTypeLabel(type)}
              </Option>
            ))}
          </Select>
        )}
      </Box>

      <DataTable
        label={i18n(archiveKindTitles[kind], intl)}
        scrollSx={{ maxHeight: 'max(16rem, calc(100dvh - 230px))' }}
        size="sm"
        stickyHeader
        sx={{
          '--TableCell-paddingX': '0.875rem',
          '--Table-headerUnderlineThickness': '1px',
          '& tbody :is(th, td)': { paddingBlock: '0.75rem', verticalAlign: 'middle' },
        }}
      >
        <thead>
          <tr>
            <th scope="col" style={{ width: 40 }} aria-label={i18n('common.selectAll', intl)} />
            <th scope="col">{i18n('common.name', intl)}</th>
            {showType && <th scope="col">{i18n('experiments.type', intl)}</th>}
            <th scope="col">{i18n('k8s.namespace', intl)}</th>
            <th scope="col">{i18n('table.created', intl)}</th>
            <th scope="col" style={{ width: 88 }}>
              {i18n('common.operation', intl)}
            </th>
          </tr>
        </thead>
        <tbody>
          {visibleArchives.map((archive) => (
            <tr key={archive.uid}>
              <td>
                <Checkbox
                  size="sm"
                  checked={selection.has(archive.uid!)}
                  slotProps={{ input: { 'aria-label': archive.name } }}
                  onChange={(event) => {
                    const { checked } = event.target
                    const uid = archive.uid!
                    setSelection((current) => {
                      const next = new Set(current)
                      if (checked) {
                        next.add(uid)
                      } else {
                        next.delete(uid)
                      }
                      return next
                    })
                  }}
                />
              </td>
              <th scope="row">
                <Typography component="div" level="title-sm" noWrap title={archive.name}>
                  <Link component={RouterLink} to={`/archives/${archive.uid}?kind=${kind}`} underline="hover">
                    {archive.name}
                  </Link>
                </Typography>
                <Typography level="body-xs" color="neutral" noWrap title={archive.uid}>
                  {archive.uid}
                </Typography>
              </th>
              {showType && <td>{archive.kind && archiveTypeLabel(archive.kind)}</td>}
              <td>{archive.namespace}</td>
              <td>
                <Typography level="body-sm" title={format(archive.created_at!, lang)}>
                  {toRelative(archive.created_at!, lang)}
                </Typography>
              </td>
              <td>
                <IconButton
                  size="sm"
                  variant="plain"
                  color="danger"
                  title={i18n('common.delete', intl)}
                  aria-label={`${i18n('common.delete', intl)} ${archive.name}`}
                  onClick={() => confirmDelete(archive)}
                >
                  <DeleteOutlinedIcon sx={compactIconSx} />
                </IconButton>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}

export default function Archives() {
  const intl = useIntl()
  const [params, setParams] = useSearchParams()
  const kind = getArchiveKind(params.get('kind'))
  const title = i18n('archives.title', intl)

  return (
    <>
      <PageHeader icon={<ArchiveOutlinedIcon />} title={title} />

      <PanelCard sx={{ p: 0, gap: 0, minHeight: 360, overflow: 'hidden', flexShrink: 0 }}>
        <Tabs
          size="sm"
          value={kind}
          onChange={(_, value) => {
            if (typeof value === 'string') {
              setParams({ kind: value })
            }
          }}
          sx={{ bgcolor: 'transparent' }}
        >
          <TabList aria-label={title} sx={{ overflowX: 'auto' }}>
            {archiveKinds.map((category) => (
              <Tab key={category} value={category} sx={{ flexShrink: 0 }}>
                {i18n(archiveKindTitles[category], intl)}
              </Tab>
            ))}
          </TabList>
          {archiveKinds.map((category) => (
            <TabPanel key={category} value={category} sx={{ p: 0 }}>
              <ArchiveList kind={category} />
            </TabPanel>
          ))}
        </Tabs>
      </PanelCard>
    </>
  )
}
