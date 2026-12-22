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
import { Box, Button, FormControl, FormLabel, IconButton, Option, Select, Tooltip, Typography } from '@mui/joy'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  CopyIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import DataTable from '@/components/DataTable'
import SortButton from '@/components/DataTable/SortButton'
import EventText from '@/components/EventText'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import { TimestampTooltip } from '@/components/ListTimestamp'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import { copyText } from '@/lib/copyText'
import { format } from '@/lib/luxon'

const headCells: { id: EventSort; label: string; width?: string }[] = [
  { id: 'created_at', label: 'table.created', width: 'max(7.5rem, 11cqi)' },
  { id: 'message', label: 'events.event.message', width: 'min(100cqi - 7.5rem, max(14rem, 31cqi))' },
  { id: 'name', label: 'events.filters.objectName' },
  { id: 'kind', label: 'events.event.kind', width: 'max(13rem, 16cqi)' },
  { id: 'namespace', label: 'k8s.namespace', width: '14%' },
]

function EventTime({ timestamp }: { timestamp: string }) {
  if (timestamp.startsWith('0001-01-01')) return null
  const [date, time] = format(timestamp).split(' ')
  return (
    <TimestampTooltip timestamp={timestamp}>
      <time dateTime={timestamp} tabIndex={0}>
        <Typography component="span" level="title-sm" fontWeight="lg">
          {time}
        </Typography>
        <Typography component="span" level="body-xs" sx={{ display: 'block' }}>
          {date}
        </Typography>
      </time>
    </TimestampTooltip>
  )
}

function CopyUid({ uid }: { uid: string }) {
  const intl = useIntl()
  return (
    <Tooltip describeChild title={<span aria-hidden>{uid}</span>} sx={{ maxWidth: '90vw', overflowWrap: 'anywhere' }}>
      <Button
        type="button"
        size="sm"
        variant="plain"
        color="neutral"
        aria-label={intl.formatMessage({ id: 'events.copyUid' }, { uid })}
        endDecorator={<CopyIcon size={14} />}
        onClick={() => void copyText(uid)}
        sx={{
          fontFamily: 'code',
          fontSize: 'xs',
          fontWeight: 'inherit',
          color: 'text.secondary',
          px: 0.5,
          ml: -0.5,
          minHeight: '1.5rem',
          '@media (pointer: coarse)': { minHeight: '2rem' },
        }}
      >
        {uid.length > 13 ? `${uid.slice(0, 8)}…${uid.slice(-4)}` : uid}
      </Button>
    </Tooltip>
  )
}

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
  const backDisabled = pending || page <= 1
  const forwardDisabled = pending || page >= total_pages
  const offset = (page - 1) * limit
  const firstRow = events.length ? offset + 1 : 0
  const lastRow = events.length ? offset + events.length : 0
  const title = i18n('events.title', intl)

  return (
    <PanelCard aria-busy={pending} sx={{ p: 0, gap: 0, overflow: 'hidden' }}>
      <DataTable
        label={title}
        scrollSx={{
          maxHeight: 'max(16rem, calc(100dvh - 230px))',
          containerType: 'inline-size',
          scrollbarGutter: 'stable',
        }}
        stickyHeader
        hoverRow
        sx={{
          '--TableCell-paddingX': '0.875rem',
          tableLayout: 'fixed',
          minWidth: '60rem',
          '& tbody td': { py: { xs: 1, sm: 1.25 }, verticalAlign: 'top' },
          '& time': { fontVariantNumeric: 'tabular-nums' },
        }}
      >
        <thead>
          <tr>
            {headCells.map(({ id, label, width }) => {
              const active = orderBy === id || (id === 'name' && orderBy === 'object_id')

              return (
                <th
                  key={id}
                  scope="col"
                  style={{ width }}
                  aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <SortButton order={orderBy === id ? order : undefined} disabled={pending} onClick={() => onSort(id)}>
                    {i18n(label, intl)}
                  </SortButton>
                  {id === 'name' && (
                    <SortButton
                      order={orderBy === 'object_id' ? order : undefined}
                      disabled={pending}
                      onClick={() => onSort('object_id')}
                    >
                      UID
                    </SortButton>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>{event.created_at && <EventTime timestamp={event.created_at} />}</td>
              <td>
                <Box sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                  {(event.reason || event.type) && (
                    <Typography
                      level="title-sm"
                      fontWeight="lg"
                      color={event.type === 'Warning' ? 'warning' : undefined}
                      startDecorator={event.type === 'Warning' && <TriangleAlertIcon />}
                    >
                      {event.reason || event.type}
                    </Typography>
                  )}
                  {event.message && <EventText text={event.message} expandable />}
                </Box>
              </td>
              <td>
                {event.name && <EventText text={event.name} />}
                {event.object_id && <CopyUid uid={event.object_id} />}
              </td>
              <td>
                <ExperimentTypeBadge kind={event.kind} />
              </td>
              <td>{event.namespace && <EventText text={event.namespace} />}</td>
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
          px: { xs: 1.5, sm: 2 },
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
        <Typography level="body-sm">
          {intl.formatMessage({ id: 'events.pageRange' }, { first: firstRow, last: lastRow, total })}
        </Typography>
        <Box sx={{ display: 'flex' }}>
          {[
            { label: 'events.firstPage', page: 1, disabled: backDisabled, Icon: ChevronsLeftIcon },
            { label: 'events.previousPage', page: page - 1, disabled: backDisabled, Icon: ChevronLeftIcon },
            { label: 'events.nextPage', page: page + 1, disabled: forwardDisabled, Icon: ChevronRightIcon },
            { label: 'events.lastPage', page: total_pages, disabled: forwardDisabled, Icon: ChevronsRightIcon },
          ].map(({ label, page, disabled, Icon }) => (
            <IconButton
              key={label}
              size="sm"
              variant="plain"
              color="neutral"
              aria-label={i18n(label, intl)}
              disabled={disabled}
              onClick={() => onPageChange(page)}
            >
              <Icon size={16} />
            </IconButton>
          ))}
        </Box>
      </Box>
    </PanelCard>
  )
}

export default EventsTable
