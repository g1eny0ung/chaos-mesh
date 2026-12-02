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
import type { TypesArchive, TypesScheduleArchive } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { Box, Button, Checkbox, IconButton, Link, Tab, TabList, TabPanel, Tabs, Typography } from '@mui/joy'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useSearchParams } from 'react-router'

import DataTable from '@/components/DataTable'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import filterByName from '@/components/DataTable/filterByName'
import { selectionTableStyles } from '@/components/DataTable/selectionLayout'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import ExperimentTypeFilter from '@/components/ExperimentTypeBadge/TypeFilter'
import ListTimestamp from '@/components/ListTimestamp'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import { type ArchiveKind, archiveKindTitles, getArchiveKind } from './kind'

const compactIconSx = { fontSize: 16 }
const archiveKinds = Object.keys(archiveKindTitles) as ArchiveKind[]

interface ArchiveListProps {
  kind: ArchiveKind
  nameQuery: string
  onNameQueryChange: (query: string) => void
}

function ArchiveList({ kind, nameQuery, onNameQueryChange }: ArchiveListProps) {
  const intl = useIntl()
  const lang = useSystemStore((state) => state.lang)
  const { setAlert, setConfirm } = useComponentActions()
  const namespace = useNamespace()
  const [typeFilter, setTypeFilter] = useState('all')
  const [selection, setSelection] = useState<Set<string>>(() => new Set())

  const experiments = useGetArchives(
    { namespace },
    {
      query: { ...resourceQueryOptions.query, enabled: kind === 'experiment' },
    },
  )
  const schedules = useGetArchivesSchedules(
    { namespace },
    {
      query: { ...resourceQueryOptions.query, enabled: kind === 'schedule' },
    },
  )
  const workflows = useGetArchivesWorkflows(
    { namespace },
    {
      query: { ...resourceQueryOptions.query, enabled: kind === 'workflow' },
    },
  )
  const {
    data: archives = [],
    isLoading,
    isError,
    error,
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

  const showType = kind !== 'workflow'
  const typeLabelPrefix = kind === 'schedule' ? 'schedules' : 'experiments'
  const archiveType = (archive: TypesScheduleArchive) => (kind === 'schedule' ? archive.schedule_type : archive.kind)
  const types = [
    ...new Set(
      archives.flatMap((archive) => {
        const type = archiveType(archive)
        return type ? [type] : []
      }),
    ),
  ]
  const activeType = types.includes(typeFilter) ? typeFilter : 'all'
  const visibleArchives = filterByName(
    activeType === 'all' ? archives : archives.filter((archive) => archiveType(archive) === activeType),
    nameQuery,
  )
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
      <LoadErrorAlert
        error={error}
        message={i18n('archives.loadFailed', intl)}
        onRetry={() => void refetch()}
        retrying={isFetching}
        sx={{ m: 2 }}
      />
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
      <ResourceListToolbar
        query={nameQuery}
        onQueryChange={(value) => {
          onNameQueryChange(value)
          setSelection(new Set())
        }}
        typeFilter={
          showType && (
            <ExperimentTypeFilter
              label={i18n(`${typeLabelPrefix}.typeFilter`, intl)}
              allTypesLabel={i18n(`${typeLabelPrefix}.allTypes`, intl)}
              kinds={types}
              value={activeType}
              onChange={(value) => {
                setTypeFilter(value ?? 'all')
                setSelection(new Set())
              }}
            />
          )
        }
      >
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
      </ResourceListToolbar>

      <DataTable
        label={i18n(archiveKindTitles[kind], intl)}
        scrollSx={{ maxHeight: 'max(16rem, calc(100dvh - 230px))' }}
        size="sm"
        stickyHeader
        sx={{
          ...selectionTableStyles,
          '--Table-headerUnderlineThickness': '1px',
          '& tbody :is(th, td)': { paddingBlock: '0.75rem', verticalAlign: 'middle' },
        }}
      >
        <thead>
          <tr>
            <th scope="col" aria-label={i18n('common.selectAll', intl)} />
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
              {showType && (
                <td>
                  <ExperimentTypeBadge kind={archiveType(archive)} />
                </td>
              )}
              <td>{archive.namespace}</td>
              <td>
                <Typography level="body-sm">
                  <ListTimestamp timestamp={archive.created_at} locale={lang} />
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
  const [nameQuery, setNameQuery] = useState('')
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
              <ArchiveList kind={category} nameQuery={nameQuery} onNameQueryChange={setNameQuery} />
            </TabPanel>
          ))}
        </Tabs>
      </PanelCard>
    </>
  )
}
