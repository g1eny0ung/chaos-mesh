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
import { type EventPageFilters, type EventPageParams, useEventPage } from '@/api/events'
import { useNamespace } from '@/api/namespace'
import experiments from '@/chaosForms/experiments'
import { Box, Stack, Typography } from '@mui/joy'
import { useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { v4 as uuid } from 'uuid'

import EventsTable from '@/components/EventsTable'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import EventFilters, { type FilterDraft } from './EventFilters'
import { readTimeRange, timeBounds } from './timeRange'

const objectKinds = [...Object.keys(experiments), 'Schedule', 'Workflow', 'WorkflowNode'].sort()

function readFilters(search: URLSearchParams): FilterDraft {
  const kind = search.get('kind') ?? ''
  const uid = search.get('object_id')?.trim()
  return {
    namespace: search.get('namespace')?.trim() ?? '',
    kind: objectKinds.includes(kind) ? kind : '',
    objectField: uid ? 'object_id' : 'name',
    objectValue: uid || search.get('name')?.trim() || '',
    timeRange: readTimeRange(search),
  }
}

function queryFilters(draft: FilterDraft): EventPageFilters {
  const filters: EventPageFilters = { ...timeBounds(draft.timeRange) }
  const namespace = draft.namespace.trim()
  const object = draft.objectValue.trim()
  if (namespace) filters.namespace = [namespace]
  if (draft.kind) filters.kind = [draft.kind]
  if (object) filters[draft.objectField] = [object]
  return filters
}

function EventsForNamespace({ filtersKey }: { filtersKey: string }) {
  const fixedNamespace = useNamespace()
  const [search, setSearch] = useSearchParams()
  const [initialFilters] = useState(() => readFilters(search))
  const [params, setParams] = useState<EventPageParams>(() => ({
    ...queryFilters(initialFilters),
    page: 1,
    limit: 12,
    sort: 'created_at',
    order: 'desc',
  }))
  const { data, error, isPending, isFetching, isError, refetch } = useEventPage({
    ...params,
    namespace: fixedNamespace ? [fixedNamespace] : params.namespace,
  })

  const hasFilters = Boolean(
    (!fixedNamespace && params.namespace) ||
    params.kind ||
    params.name ||
    params.object_id ||
    params.start ||
    params.end,
  )

  const updateFilters = (draft: FilterDraft) => {
    const filters = queryFilters(draft)
    const next = new URLSearchParams()
    for (const key of ['namespace', 'kind', 'name', 'object_id'] as const) {
      if (key === 'namespace' && fixedNamespace) continue
      const value = filters[key]?.[0]
      if (value) next.set(key, value)
    }
    const range = draft.timeRange
    if (typeof range !== 'string') {
      next.set('start', range.start)
      next.set('end', range.end)
    } else if (range !== 'allTime') {
      next.set('range', range)
    }
    if (next.toString() !== search.toString()) {
      setSearch(next, { replace: true, state: { filtersKey } })
    }
    setParams(({ limit, sort, order }) => ({ ...filters, page: 1, limit, sort, order }))
  }

  return (
    <Stack
      spacing={2}
      sx={{
        transformOrigin: '0 0',
        '@media (prefers-reduced-motion: no-preference)': { animation: 'events-content-in 300ms ease-out' },
        '@keyframes events-content-in': {
          from: { opacity: 0, transform: 'scale(0.9)' },
          to: { opacity: 1, transform: 'scale(1)' },
        },
      }}
    >
      <EventFilters
        fixedNamespace={fixedNamespace}
        objectKinds={objectKinds}
        initialFilters={initialFilters}
        appliedRange={params.start && params.end ? { start: params.start, end: params.end } : undefined}
        onFiltersChange={updateFilters}
      />
      {isPending ? (
        <Box sx={{ position: 'relative', minHeight: '12rem' }}>
          <LoadingOverlay contained />
        </Box>
      ) : isError ? (
        <LoadErrorAlert
          error={error}
          message={i18n('events.loadFailed')}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : data.total === 0 && params.page === 1 ? (
        <PanelCard>
          <NotFound illustrated>
            <Typography>{i18n(hasFilters ? 'events.filters.noMatches' : 'events.notFound')}</Typography>
          </NotFound>
        </PanelCard>
      ) : (
        <EventsTable
          data={data}
          order={params.order}
          orderBy={params.sort}
          pending={isFetching}
          onPageChange={(page) => setParams((current) => ({ ...current, page }))}
          onRowsPerPageChange={(limit) => setParams((current) => ({ ...current, limit, page: 1 }))}
          onSort={(sort) =>
            setParams((current) => ({
              ...current,
              sort,
              order: current.sort === sort && current.order === 'asc' ? 'desc' : 'asc',
              page: 1,
            }))
          }
        />
      )}
    </Stack>
  )
}

export default function Events() {
  // Direct hash navigations share the router's "default" key. Only our own
  // filter edits should carry the current filters over to the new URL.
  const location = useLocation()
  const filtersKey = useMemo(() => location.state?.filtersKey ?? uuid(), [location])
  return <EventsForNamespace key={filtersKey} filtersKey={filtersKey} />
}
