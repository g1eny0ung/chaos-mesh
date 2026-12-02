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
import type { EventPage, EventPageParams, EventSort } from '@/api/events'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import FirstPageIcon from '@mui/icons-material/FirstPage'
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft'
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import LastPageIcon from '@mui/icons-material/LastPage'
import { Box, Button, FormControl, FormLabel, IconButton, Option, Select, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

import DataTable from '@/components/DataTable'
import EventText from '@/components/EventText'
import ListTimestamp from '@/components/ListTimestamp'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

const headCells: { id: EventSort; label: string }[] = [
  { id: 'object_id', label: 'uuid' },
  { id: 'namespace', label: 'namespace' },
  { id: 'name', label: 'name' },
  { id: 'kind', label: 'kind' },
  { id: 'created_at', label: 'started' },
  { id: 'message', label: 'message' },
]

interface EventsTableProps {
  data: EventPage
  order: EventPageParams['order']
  orderBy: EventSort
  pending: boolean
  onPageChange: (page: number) => void
  onRowsPerPageChange: (limit: number) => void
  onSort: (sort: EventSort) => void
}

const EventsTable: ReactFCWithChildren<EventsTableProps> = ({
  data,
  order,
  orderBy,
  pending,
  onPageChange,
  onRowsPerPageChange,
  onSort,
}) => {
  const intl = useIntl()
  const { events, page, limit, total, total_pages } = data
  const lastPage = Math.ceil(total / limit)
  const backDisabled = pending || page <= 1
  const beyondLastPage = page > 1 && page > total_pages
  const forwardDisabled = pending || page >= lastPage || beyondLastPage
  const offset = (page - 1) * limit
  const firstRow = events.length ? offset + 1 : 0
  const lastRow = events.length ? offset + events.length : 0
  const title = i18n('events.title', intl)

  return (
    <PanelCard aria-busy={pending} sx={{ p: 0, gap: 0, overflow: 'hidden' }}>
      <DataTable
        label={title}
        scrollSx={{ maxHeight: 'max(16rem, calc(100dvh - 230px))' }}
        stickyHeader
        hoverRow
        sx={{
          '--TableCell-paddingX': '0.875rem',
          '& thead th:not([aria-sort]) button:not(:hover, :focus-visible) svg': { opacity: 0 },
          '& thead th[aria-sort="ascending"] svg': { transform: 'rotate(180deg)' },
          '& tbody td': { paddingBlock: '0.75rem' },
        }}
      >
        <thead>
          <tr>
            {headCells.map(({ id, label }) => {
              const active = orderBy === id

              return (
                <th
                  key={id}
                  scope="col"
                  aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <Button
                    size="sm"
                    color="neutral"
                    variant="plain"
                    disabled={pending}
                    onClick={() => onSort(id)}
                    type="button"
                    sx={{ px: 0.5, '&:focus-visible': { outlineOffset: -2 } }}
                    endDecorator={<ArrowDownwardIcon aria-hidden sx={{ fontSize: 16 }} />}
                  >
                    {i18n(`events.event.${label}`, intl)}
                  </Button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>{event.object_id}</td>
              <td>{event.namespace}</td>
              <td>{event.name && <EventText text={event.name} maxInlineSize="min(18rem, 35vw)" />}</td>
              <td>{event.kind}</td>
              <td>
                <ListTimestamp timestamp={event.created_at} mode="absolute" />
              </td>
              <td>
                <Box sx={{ minWidth: '16rem', maxWidth: '36rem', whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                  {event.message}
                </Box>
              </td>
            </tr>
          ))}
          {events.length === 0 && (
            <tr>
              <td colSpan={headCells.length} style={{ textAlign: 'center' }}>
                {i18n('events.notFound', intl)}
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          columnGap: 2,
          rowGap: 1,
          px: 2,
          py: 1,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <FormControl size="sm" orientation="horizontal" disabled={pending}>
          <FormLabel>{i18n('events.eventsPerPage', intl)}</FormLabel>
          <Select
            value={limit}
            onChange={(_, value) => {
              if (value !== null) onRowsPerPageChange(value)
            }}
          >
            {[12, 25, 50].map((size) => (
              <Option key={size} value={size}>
                {size}
              </Option>
            ))}
          </Select>
        </FormControl>
        <Typography level="body-sm">{`${firstRow} - ${lastRow} of ${total}`}</Typography>
        <Box sx={{ display: 'flex' }}>
          {[
            { label: 'first page', page: 1, disabled: backDisabled, Icon: FirstPageIcon },
            { label: 'previous page', page: page - 1, disabled: backDisabled, Icon: KeyboardArrowLeftIcon },
            { label: 'next page', page: page + 1, disabled: forwardDisabled, Icon: KeyboardArrowRightIcon },
            { label: 'last page', page: lastPage, disabled: forwardDisabled, Icon: LastPageIcon },
          ].map(({ label, page, disabled, Icon }) => (
            <IconButton
              key={label}
              size="sm"
              variant="plain"
              color="neutral"
              aria-label={label}
              disabled={disabled}
              onClick={() => onPageChange(page)}
            >
              <Icon sx={{ fontSize: 16 }} />
            </IconButton>
          ))}
        </Box>
      </Box>
    </PanelCard>
  )
}

export default EventsTable
