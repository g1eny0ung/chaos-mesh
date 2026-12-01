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
import { isPermissionDenied } from '@/api/queryUtils'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlineOutlined'
import { Alert, Box, Button, Stack, Typography } from '@mui/joy'
import { useState } from 'react'

import EventsTable from '@/components/EventsTable'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import EventFilters from './EventFilters'

function EventsForNamespace({ fixedNamespace }: { fixedNamespace?: string }) {
  const [params, setParams] = useState<EventPageParams>({
    page: 1,
    limit: 12,
    sort: 'created_at',
    order: 'desc',
  })
  const { data, error, isPending, isFetching, isError, refetch } = useEventPage({
    ...params,
    namespace: fixedNamespace ? [fixedNamespace] : params.namespace,
  })

  const hasFilters = Boolean(
    params.namespace || params.kind || params.name || params.object_id || params.start || params.end,
  )

  const updateFilters = (filters: EventPageFilters) => {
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
      <EventFilters fixedNamespace={fixedNamespace} onFiltersChange={updateFilters} />
      {isPending ? (
        <Box sx={{ position: 'relative', minHeight: '12rem' }}>
          <LoadingOverlay contained />
        </Box>
      ) : isError ? (
        <Alert
          role="alert"
          color="danger"
          variant="soft"
          startDecorator={<ErrorOutlineIcon sx={{ fontSize: 20 }} />}
          endDecorator={
            <Button size="sm" color="neutral" variant="soft" disabled={isFetching} onClick={() => void refetch()}>
              {i18n('events.retry')}
            </Button>
          }
        >
          {i18n(isPermissionDenied(error) ? 'common.insufficientPermissions' : 'events.loadFailed')}
        </Alert>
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
  const fixedNamespace = useNamespace()

  return <EventsForNamespace key={fixedNamespace} fixedNamespace={fixedNamespace} />
}
