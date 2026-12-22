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
import { isPermissionDenied, retryRead } from '@/api/queryUtils'
import { getEventsPage } from '@/openapi'
import type { CoreWorkflowMeta, TypesExperiment, TypesSchedule } from '@/openapi/index.schemas'
import { Box, Button, IconButton, Link, Option, Select, Stack, Typography } from '@mui/joy'
import { useInfiniteQuery } from '@tanstack/react-query'
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, RefreshCwIcon, Undo2Icon } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'

import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'

import DateTime from '@/lib/luxon'

import TimelineBoard, { TimelineSummary } from './TimelineBoard'
import './activity-timeline.css'
import { buildTimeline } from './timelineData'

const hour = 3_600_000
const rangeOptions = [0.25, 1, 6, 24, 72, 168]

interface ActivityTimelineProps {
  experiments?: TypesExperiment[]
  schedules?: TypesSchedule[]
  workflows?: CoreWorkflowMeta[]
  resourcesPending: boolean
  resourceErrors: unknown[]
  refreshResources: () => void
}

interface Range {
  hours: number
  end: number
  latest: number
  previous?: Range
}

function latestRange(hours: number): Range {
  const end = Math.floor(Date.now() / 1000) * 1000
  return { hours, end, latest: end }
}

export default function ActivityTimeline({
  experiments,
  schedules,
  workflows,
  resourcesPending,
  resourceErrors,
  refreshResources,
}: ActivityTimelineProps) {
  const intl = useIntl()
  const id = useId()
  const namespace = useNamespace()
  const savedRange: Range | undefined = useLocation().state?.timeline
  const navigate = useNavigate()
  const [initial] = useState(() => latestRange(1))
  const range = savedRange ?? initial
  const changeRange = useCallback(
    (timeline: Range) => void navigate('.', { replace: true, state: { timeline } }),
    [navigate],
  )
  // Back from Events or a detail page must restore even the first, untouched hour.
  useEffect(() => {
    if (!savedRange) changeRange(initial)
  }, [savedRange, initial, changeRange])

  const from = range.end - range.hours * hour
  const window = useMemo(() => ({ start: from, end: range.end }), [from, range.end])
  const start = new Date(from).toISOString()
  const end = new Date(range.end).toISOString()

  const {
    data,
    isPending: eventsPending,
    error: eventsError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['activity-timeline-events', namespace, start, end],
    initialPageParam: 1,
    retry: retryRead,
    queryFn: ({ pageParam, signal }) =>
      getEventsPage(
        {
          page: pageParam,
          limit: 150,
          start,
          end,
          namespace: namespace ? [namespace] : undefined,
          sort: 'created_at',
          order: 'desc',
        },
        signal,
      ),
    getNextPageParam: (page) => page.next_page ?? undefined,
  })
  const { lanes, eventCount } = useMemo(
    () =>
      buildTimeline({
        experiments,
        schedules,
        workflows,
        events: data?.pages.flatMap((page) => page.events) ?? [],
        window,
      }),
    [experiments, schedules, workflows, data, window],
  )

  const message = (name: string) => intl.formatMessage({ id: `dashboard.timeline.${name}` })
  const duration = (hours: number) => {
    const unit = hours < 1 ? 'minute' : hours > 24 ? 'day' : 'hour'
    const value = hours < 1 ? 60 * hours : hours > 24 ? hours / 24 : hours
    return intl.formatNumber(value, { style: 'unit', unit, unitDisplay: 'long' })
  }
  const startDate = DateTime.fromMillis(from)
  const endDate = DateTime.fromMillis(range.end)
  const sameDay = startDate.hasSame(endDate, 'day')
  const pending = resourcesPending || eventsPending
  const showTimeline = !pending && lanes.length > 0
  const errors = eventsError ? [...resourceErrors, eventsError] : resourceErrors
  const retry = () => {
    if (resourceErrors.length > 0) refreshResources()
    if (isFetchNextPageError) void fetchNextPage()
    else if (eventsError) void refetch()
  }
  const refresh = () => {
    const next = latestRange(range.hours)
    if (next.end === range.end) void refetch()
    changeRange(next)
    refreshResources()
  }

  const zoom = useCallback(
    (at: number) => {
      const hours = range.hours > 1 ? 1 : 0.25
      const size = hours * hour
      const end = Math.min(range.end, Math.max(from + size, Math.floor(at / 1000) * 1000 + size / 2))
      changeRange({ hours, end, latest: range.latest, previous: range })
    },
    [changeRange, from, range],
  )

  return (
    <PanelCard
      component="section"
      aria-labelledby={id}
      className="activity-timeline"
      sx={{ display: 'block', p: 0, minWidth: 0, overflow: 'hidden' }}
    >
      <header className="timeline-header">
        <div className="timeline-heading">
          <Typography id={id} component="h2" level="h2" sx={{ fontSize: 'lg' }}>
            {message('title')}
          </Typography>
          {showTimeline && <TimelineSummary lanes={lanes} window={window} partial={hasNextPage || errors.length > 0} />}
        </div>
        <div className="timeline-context">
          {range.previous && (
            <Button
              size="sm"
              variant="plain"
              color="neutral"
              startDecorator={<Undo2Icon />}
              onClick={() => changeRange(range.previous!)}
            >
              {message('back')}
            </Button>
          )}
          <Typography level="body-sm" className="timeline-date">
            {startDate.toFormat('M/d')}
            {!sameDay && ` – ${endDate.toFormat('M/d')}`}
          </Typography>
        </div>
        <div className="timeline-controls">
          <IconButton
            size="sm"
            variant="plain"
            aria-label={message('previous')}
            title={message('previous')}
            onClick={() => changeRange({ ...range, end: from })}
          >
            <ChevronLeftIcon />
          </IconButton>
          <Select
            size="sm"
            variant="soft"
            color="neutral"
            className="timeline-picker"
            listboxId="timeline-range-options"
            startDecorator={<ClockIcon />}
            value={range.hours}
            aria-label={intl.formatMessage({ id: 'timeRange.label' })}
            onChange={(_, hours) => hours && changeRange({ ...range, hours, previous: undefined })}
          >
            {rangeOptions.map((hours) => (
              <Option key={hours} value={hours}>
                {duration(hours)}
              </Option>
            ))}
          </Select>
          <IconButton
            size="sm"
            variant="plain"
            aria-label={message('next')}
            title={message('next')}
            disabled={range.end >= range.latest}
            onClick={() => changeRange({ ...range, end: Math.min(range.latest, range.end + range.hours * hour) })}
          >
            <ChevronRightIcon />
          </IconButton>
          <IconButton
            size="sm"
            variant="plain"
            aria-label={message('refresh')}
            title={message('refresh')}
            onClick={refresh}
          >
            <RefreshCwIcon />
          </IconButton>
        </div>
      </header>
      {errors.length > 0 && (
        <LoadErrorAlert
          error={errors.find((error) => !isPermissionDenied(error)) ?? errors[0]}
          message={message('loadFailed')}
          onRetry={retry}
          retrying={isFetching}
          sx={{ mx: 2, mb: 1.5 }}
        />
      )}
      {(pending || (!lanes.length && !errors.length)) && (
        <Box sx={{ minHeight: 132, position: 'relative', display: 'grid', placeItems: 'center', px: 2 }}>
          {pending ? <LoadingOverlay contained /> : <Typography level="body-sm">{message('empty')}</Typography>}
        </Box>
      )}
      {showTimeline && (
        <TimelineBoard
          key={`${start}:${end}`}
          lanes={lanes}
          window={window}
          onZoom={range.hours > 0.25 ? zoom : undefined}
        />
      )}
      <Stack
        direction="row"
        useFlexGap
        sx={{
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 1.5,
          rowGap: 0.5,
          px: 2,
          py: 1.25,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Typography level="body-xs" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {startDate.toFormat('MM/dd HH:mm:ss')} – {endDate.toFormat(sameDay ? 'HH:mm:ss' : 'MM/dd HH:mm:ss')}
        </Typography>
        {hasNextPage && (
          <Button
            size="sm"
            variant="plain"
            color="neutral"
            disabled={isFetching}
            loading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {message('loadEarlier')}
          </Button>
        )}
        {eventCount > 0 && (
          <Link
            level="body-sm"
            component={RouterLink}
            to={`/events?${new URLSearchParams({ start, end })}`}
            endDecorator={<ArrowRightIcon />}
            sx={{ ml: 'auto', '--Icon-fontSize': '1em' }}
          >
            {message('viewEvents')} ({intl.formatNumber(eventCount)}
            {hasNextPage ? '+' : ''})
          </Link>
        )}
      </Stack>
    </PanelCard>
  )
}
