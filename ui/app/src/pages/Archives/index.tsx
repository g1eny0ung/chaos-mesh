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
import { useReadAccess } from '@/api/readAccess'
import {
  getDeleteArchivesMutationOptions,
  getDeleteArchivesSchedulesMutationOptions,
  getDeleteArchivesSchedulesUidMutationOptions,
  getDeleteArchivesUidMutationOptions,
  getDeleteArchivesWorkflowsMutationOptions,
  getDeleteArchivesWorkflowsUidMutationOptions,
  getGetArchivesQueryOptions,
  getGetArchivesSchedulesQueryOptions,
  getGetArchivesWorkflowsQueryOptions,
} from '@/openapi'
import type { TypesArchive, TypesScheduleArchive } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import { Box, Button, Checkbox, IconButton, Link, Tab, TabList, TabPanel, Tabs, Typography } from '@mui/joy'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArchiveIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useSearchParams } from 'react-router'

import DataTable from '@/components/DataTable'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import filterByName from '@/components/DataTable/filterByName'
import { resourceListCard, resourceListPlaceholder, selectionTableStyles } from '@/components/DataTable/selectionLayout'
import useRowSelection from '@/components/DataTable/useRowSelection'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import ListTimestamp from '@/components/ListTimestamp'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import ReadError from '@/components/ReadError'
import i18n from '@/components/T'

import { type ArchiveKind, archiveKindTitles, getArchiveKind } from './kind'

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
  const access = useReadAccess()
  const canRead = access[kind] && !access.error
  const [typeFilter, setTypeFilter] = useState('all')

  const queryOptions = {
    experiment: getGetArchivesQueryOptions,
    schedule: getGetArchivesSchedulesQueryOptions,
    workflow: getGetArchivesWorkflowsQueryOptions,
  }[kind]
  const deleteOneOptions = {
    experiment: getDeleteArchivesUidMutationOptions,
    schedule: getDeleteArchivesSchedulesUidMutationOptions,
    workflow: getDeleteArchivesWorkflowsUidMutationOptions,
  }[kind]
  const deleteManyOptions = {
    experiment: getDeleteArchivesMutationOptions,
    schedule: getDeleteArchivesSchedulesMutationOptions,
    workflow: getDeleteArchivesWorkflowsMutationOptions,
  }[kind]

  const {
    data: archives = [],
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useQuery(queryOptions({ namespace }, { query: { ...resourceQueryOptions.query, enabled: canRead } }))
  const deleteOne = useMutation(deleteOneOptions())
  const deleteMany = useMutation(deleteManyOptions())

  const showType = kind !== 'workflow'
  const typeLabelPrefix = kind === 'schedule' ? 'schedules' : 'experiments'
  const archiveType = (archive: TypesScheduleArchive) => (kind === 'schedule' ? archive.schedule_type : archive.kind)
  const types = new Set<string>()
  if (showType) {
    for (const archive of archives) {
      const type = archiveType(archive)
      if (type) types.add(type)
    }
    if (typeFilter !== 'all') types.add(typeFilter)
  }
  const visibleArchives = filterByName(
    typeFilter === 'all' ? archives : archives.filter((archive) => archiveType(archive) === typeFilter),
    nameQuery,
  )
  const selection = useRowSelection(visibleArchives)
  const { selectedUids } = selection

  const confirmDelete = (archive?: TypesArchive) =>
    setConfirm({
      title: archive ? `${i18n('common.delete', intl)} ${archive.name}` : i18n('archives.deleteMulti', intl),
      description: i18n('archives.deleteDesc', intl),
      handle: async () => {
        if (archive) {
          await deleteOne.mutateAsync({ uid: archive.uid! })
        } else {
          await deleteMany.mutateAsync({ params: { uids: selectedUids.join(',') } })
        }

        await refetch()
        selection.remove(archive ? [archive.uid!] : selectedUids)
        setAlert({ type: 'success', message: i18n('confirm.success.delete', intl) })
      },
    })

  if (access.error || (access.ready && !canRead)) {
    return (
      <Box sx={{ m: 2 }}>
        <ReadError error={access.error} denied={!access.error} />
      </Box>
    )
  }

  if (!access.ready || isLoading) {
    return (
      <Box sx={resourceListPlaceholder}>
        <LoadingOverlay contained />
      </Box>
    )
  }

  if (isError) {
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

  if (!archives.length && typeFilter === 'all' && !nameQuery) {
    return (
      <NotFound sx={{ ...resourceListPlaceholder, textAlign: 'center' }}>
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
          selection.clear()
        }}
        typeFilter={
          showType
            ? {
                resource: typeLabelPrefix,
                kinds: [...types],
                value: typeFilter,
                onChange: (value) => {
                  setTypeFilter(value)
                  selection.clear()
                },
              }
            : undefined
        }
      >
        <SelectionSummary {...selection.summaryProps} totalMessage="archives.totalCount" />
        {selectedUids.length > 0 && (
          <Button
            size="sm"
            variant="plain"
            color="danger"
            startDecorator={<Trash2Icon />}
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
        sx={selectionTableStyles}
      >
        <thead>
          <tr>
            <th scope="col" aria-label={i18n('common.selectAll', intl)} />
            <th scope="col">{i18n('common.name', intl)}</th>
            {showType && <th scope="col">{i18n('table.type', intl)}</th>}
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
                <Checkbox size="sm" {...selection.checkboxProps(archive)} />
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
                  <Trash2Icon size={16} />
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
      <PageHeader icon={<ArchiveIcon />} title={title} />

      <PanelCard sx={resourceListCard}>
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
