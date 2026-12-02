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
import { isPermissionDenied, retryUnlessPermissionDenied } from '@/api/queryUtils'
import { getEventsPage } from '@/openapi'
import type { CoreWorkflowMeta, TypesExperiment, TypesSchedule } from '@/openapi/index.schemas'
import { Alert, Box, Button, Link, Option, Select, Stack, ToggleButtonGroup, Typography } from '@mui/joy'
import { useInfiniteQuery } from '@tanstack/react-query'
import { type CSSProperties, useId, useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink } from 'react-router'

import { TimestampTooltip } from '@/components/ListTimestamp'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'

import './activity-timeline.css'
import {
  type TimelineKind,
  type TimelineLane,
  type TimelineMark,
  type TimelineWindow,
  buildTimeline,
} from './timelineData'

const hour = 3_600_000
const bucketCount = 10
const retryTimelineEvents = retryUnlessPermissionDenied(3)
const rangeOptions = [
  [0.25, 'last15Minutes'],
  [1, 'lastHour'],
  [6, 'last6Hours'],
  [24, 'lastDay'],
  [72, 'last3Days'],
  [168, 'last7Days'],
] as const
const kindLabels = {
  workflow: 'workflows.single',
  schedule: 'schedules.single',
  experiment: 'experiments.single',
  event: 'dashboard.timeline.otherEvents',
}
const resourceRoutes = {
  workflow: '/workflows',
  schedule: '/schedules',
  experiment: '/experiments',
}

interface ActivityTimelineProps {
  experiments?: TypesExperiment[]
  schedules?: TypesSchedule[]
  workflows?: CoreWorkflowMeta[]
  resourcesPending: boolean
  resourceErrors: unknown[]
  refreshResources: () => void
}

interface Selection {
  laneId: string
  markIds: string[]
}

function timePosition(time: number, window: TimelineWindow) {
  return Math.max(0, Math.min(1, (time - window.start) / (window.end - window.start))) * 100
}

function bucketPoints(marks: TimelineMark[], window: TimelineWindow) {
  const buckets = new Map<number, TimelineMark[]>()
  for (const mark of marks) {
    const index = Math.min(bucketCount - 1, Math.floor((timePosition(mark.at, window) * bucketCount) / 100))
    const group = buckets.get(index)
    if (group) {
      group.push(mark)
    } else {
      buckets.set(index, [mark])
    }
  }
  return [...buckets]
}

function isWarning(mark: TimelineMark) {
  return mark.type === 'event' && (mark.event.type === 'Warning' || mark.event.reason === 'Failed')
}

function pointShape(marks: TimelineMark[]) {
  if (marks.some(isWarning)) {
    return 'warning'
  }
  if (marks.some((mark) => mark.type === 'trigger')) {
    return 'trigger'
  }
  return marks[0].type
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
  const [range, setRange] = useState(() => ({ hours: 1, end: Date.now() }))
  const [view, setView] = useState<'lanes' | 'chronological'>('lanes')
  const [selection, setSelection] = useState<Selection>()
  const window = { start: range.end - range.hours * hour, end: range.end }
  const start = new Date(window.start).toISOString()
  const end = new Date(window.end).toISOString()
  const {
    data: eventData,
    isPending: eventsPending,
    error: eventsError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: retryEvents,
  } = useInfiniteQuery({
    queryKey: ['activity-timeline-events', namespace, start, end],
    initialPageParam: 1,
    retry: retryTimelineEvents,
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
  const lanes = buildTimeline({
    experiments,
    schedules,
    workflows,
    events: eventData?.pages.flatMap((page) => page.events),
    window,
  })
  const selectedLane = lanes.find((lane) => lane.id === selection?.laneId)
  const selectedMarks = selectedLane?.marks.filter((mark) => selection?.markIds.includes(mark.id)) ?? []

  const message = (name: string) => intl.formatMessage({ id: `dashboard.timeline.${name}` })
  const kindLabel = (kind: TimelineKind) => intl.formatMessage({ id: kindLabels[kind] })
  const objectName = (lane: TimelineLane) => lane.name ?? kindLabel(lane.kind)
  const formatAxisTime = (time: number) =>
    range.hours >= 24
      ? intl.formatDate(time, {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        })
      : intl.formatTime(time, { hour: '2-digit', minute: '2-digit' })
  const formatTime = (time: number) =>
    intl.formatDate(time, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  const markName = (mark: TimelineMark) => {
    if (mark.type === 'event') {
      return mark.event.reason || message('event')
    }
    if (mark.type === 'interval') {
      return message(mark.ongoing ? 'running' : 'execution')
    }
    return message(mark.type)
  }

  const markTime = (mark: TimelineMark) => {
    if (mark.type !== 'interval') {
      return formatTime(mark.at)
    }
    return intl.formatMessage(
      { id: mark.ongoing ? 'dashboard.timeline.ongoingSince' : 'dashboard.timeline.timeRange' },
      { start: formatTime(mark.at), end: formatTime(mark.end) },
    )
  }

  const selectMarks = (lane: TimelineLane, marks: TimelineMark[]) =>
    setSelection({ laneId: lane.id, markIds: marks.map((mark) => mark.id) })

  const isSelected = (lane: TimelineLane, marks: TimelineMark[]) =>
    selection?.laneId === lane.id && marks.some((mark) => selection.markIds.includes(mark.id))

  const chooseRange = (hours: number) => {
    setRange({ hours, end: Date.now() })
    setSelection(undefined)
  }

  const retry = () => {
    if (resourceErrors.length > 0) {
      refreshResources()
    }
    if (eventsError) {
      void retryEvents()
    }
  }

  const renderPoints = (lane: TimelineLane, marks: TimelineMark[]) => (
    <div className="activity-timeline-track">
      {bucketPoints(marks, window).map(([bucket, group]) => {
        const first = group[0]
        const left = (bucket / bucketCount) * 100
        const width = 100 / bucketCount
        const anchor = group.length > 1 ? 50 : ((timePosition(first.at, window) - left) / width) * 100
        const label =
          group.length === 1
            ? `${objectName(lane)}, ${markName(first)}, ${markTime(first)}`
            : intl.formatMessage(
                { id: 'dashboard.timeline.groupLabel' },
                {
                  name: objectName(lane),
                  count: group.length,
                  start: formatAxisTime(first.at),
                  end: formatAxisTime(group[group.length - 1].at),
                },
              )

        return (
          <button
            key={bucket}
            type="button"
            className="activity-timeline-point"
            data-shape={pointShape(group)}
            aria-label={label}
            title={label}
            aria-pressed={isSelected(lane, group)}
            style={
              {
                '--point-left': `${left}%`,
                '--point-width': `${width}%`,
                '--point-anchor': `${anchor}%`,
              } as CSSProperties
            }
            onClick={() => selectMarks(lane, group)}
          >
            <span className="activity-timeline-glyph" aria-hidden="true">
              {group.length > 1 && intl.formatNumber(group.length)}
            </span>
          </button>
        )
      })}
    </div>
  )

  const renderLane = (lane: TimelineLane) => {
    const points = lane.marks.filter((mark) => mark.type !== 'interval' && mark.type !== 'event')
    const events = lane.marks.filter((mark) => mark.type === 'event')
    const intervals = lane.marks.filter((mark) => mark.type === 'interval')

    return (
      <div className="activity-timeline-lane" data-kind={lane.kind} key={lane.id}>
        <div className="activity-timeline-name">
          <Typography level="title-sm">{objectName(lane)}</Typography>
          {lane.kind !== 'event' && (
            <Typography level="body-xs">
              {kindLabel(lane.kind)}
              {lane.namespace && ` · ${lane.namespace}`}
              {lane.status && ` · ${intl.formatMessage({ id: `status.${lane.status}` })}`}
            </Typography>
          )}
        </div>
        <div>
          {intervals.map((mark) => {
            const left = timePosition(mark.at, window)
            const right = timePosition(mark.end, window)
            return (
              <div className="activity-timeline-track" key={mark.id}>
                <button
                  type="button"
                  className="activity-timeline-interval"
                  data-ongoing={mark.ongoing}
                  aria-label={`${objectName(lane)}, ${markName(mark)}, ${markTime(mark)}`}
                  aria-pressed={isSelected(lane, [mark])}
                  style={{ '--interval-left': `${left}%`, '--interval-right': `${100 - right}%` } as CSSProperties}
                  onClick={() => selectMarks(lane, [mark])}
                >
                  <span aria-hidden="true" />
                </button>
              </div>
            )
          })}
          {points.length > 0 && renderPoints(lane, points)}
          {events.length > 0 && renderPoints(lane, events)}
        </div>
      </div>
    )
  }

  const chronological =
    view === 'chronological'
      ? lanes.flatMap((lane) => lane.marks.map((mark) => ({ lane, mark }))).sort((a, b) => b.mark.at - a.mark.at)
      : []
  const pending = resourcesPending || eventsPending
  const errors = eventsError ? [...resourceErrors, eventsError] : resourceErrors
  const hasError = errors.length > 0

  return (
    <PanelCard component="section" aria-labelledby={id} sx={{ gap: 0, p: 0, minWidth: 0, overflow: 'hidden' }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, px: 2, py: 1.5 }}
      >
        <Typography id={id} component="h2" level="h2" sx={{ fontSize: 'lg' }}>
          {message('title')}
        </Typography>
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Select
            size="sm"
            variant="soft"
            color="neutral"
            value={range.hours}
            aria-label={message('rangeLabel')}
            onChange={(_, value) => value !== null && chooseRange(value)}
          >
            {rangeOptions.map(([hours, label]) => (
              <Option key={hours} value={hours}>
                {message(label)}
              </Option>
            ))}
          </Select>
          <ToggleButtonGroup
            size="sm"
            variant="outlined"
            value={view}
            aria-label={message('viewLabel')}
            onChange={(_, value) => {
              if (value === 'lanes' || value === 'chronological') {
                setView(value)
              }
            }}
          >
            <Button value="lanes">{message('lanes')}</Button>
            <Button value="chronological">{message('chronological')}</Button>
          </ToggleButtonGroup>
          <Button
            size="sm"
            variant="plain"
            color="neutral"
            onClick={() => {
              chooseRange(range.hours)
              refreshResources()
            }}
          >
            {message('refresh')}
          </Button>
        </Stack>
      </Stack>

      {hasError && (
        <Alert
          color="danger"
          variant="soft"
          sx={{ mx: 2, mb: 1.5 }}
          endDecorator={
            <Button size="sm" color="danger" variant="soft" onClick={retry}>
              <T id="common.retry" />
            </Button>
          }
        >
          {errors.every(isPermissionDenied) ? <T id="common.insufficientPermissions" /> : message('loadFailed')}
        </Alert>
      )}

      {lanes.length === 0 ? (
        <Box sx={{ minHeight: 168, position: 'relative', display: 'grid', placeItems: 'center', px: 2 }}>
          {pending ? (
            <LoadingOverlay contained />
          ) : (
            !hasError && <Typography level="body-sm">{message('empty')}</Typography>
          )}
        </Box>
      ) : (
        <div className="activity-timeline-scroll" role="region" tabIndex={0} aria-label={message(view)}>
          {view === 'lanes' ? (
            <>
              <div className="activity-timeline-axis">
                <Typography level="body-xs" className="activity-timeline-axis-label">
                  {message('object')}
                </Typography>
                <div className="activity-timeline-ticks" aria-hidden="true">
                  {[0, 25, 50, 75, 100].map((tick) => (
                    <Typography
                      key={tick}
                      level="body-xs"
                      component="span"
                      style={{ '--tick': `${tick}%` } as CSSProperties}
                    >
                      {formatAxisTime(window.start + ((window.end - window.start) * tick) / 100)}
                    </Typography>
                  ))}
                </div>
              </div>
              {lanes.map(renderLane)}
            </>
          ) : (
            <ol className="activity-timeline-feed">
              {chronological.map(({ lane, mark }) => (
                <li key={`${lane.id}:${mark.id}`}>
                  <TimestampTooltip timestamp={mark.timestamp}>
                    <button
                      type="button"
                      data-kind={lane.kind}
                      data-warning={isWarning(mark)}
                      aria-pressed={isSelected(lane, [mark])}
                      onClick={() => selectMarks(lane, [mark])}
                    >
                      <span className="activity-timeline-feed-dot" aria-hidden="true" />
                      <span>
                        <Typography level="title-sm" component="span">
                          {lane.kind === 'event' && (mark.type === 'event' || mark.type === 'trigger')
                            ? (mark.event.name ?? objectName(lane))
                            : objectName(lane)}
                        </Typography>
                        <Typography level="body-xs" component="span">
                          {kindLabel(lane.kind)} · {markName(mark)}
                        </Typography>
                      </span>
                      <Typography level="body-xs" component="time" dateTime={mark.timestamp}>
                        {formatAxisTime(mark.at)}
                      </Typography>
                    </button>
                  </TimestampTooltip>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {hasNextPage && (
        <Box sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button
            size="sm"
            variant="soft"
            color="neutral"
            loading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {message('loadEarlier')}
          </Button>
        </Box>
      )}

      {selectedLane && selectedMarks.length > 0 && (
        <Box sx={{ px: 2, py: 1.5, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.level1' }}>
          <Stack
            direction="row"
            useFlexGap
            sx={{ alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1 }}
          >
            <Typography level="title-sm">{objectName(selectedLane)}</Typography>
            {selectedLane.kind !== 'event' && (
              <Link
                component={RouterLink}
                level="body-sm"
                to={`${resourceRoutes[selectedLane.kind]}/${selectedLane.id}`}
              >
                {message('openObject')}
              </Link>
            )}
          </Stack>
          <ul className="activity-timeline-details" aria-live="polite">
            {selectedMarks.map((mark) => (
              <li key={mark.id}>
                <Typography level="body-sm">
                  {markName(mark)}
                  {(mark.type === 'event' || mark.type === 'trigger') && mark.event.kind && (
                    <Typography component="span" level="body-xs">
                      {' · '}
                      {[mark.event.kind, mark.event.name].filter(Boolean).join(' ')}
                    </Typography>
                  )}
                </Typography>
                <Typography level="body-xs">
                  <TimestampTooltip
                    timestamp={mark.timestamp}
                    endTimestamp={mark.type === 'interval' ? mark.endTimestamp : undefined}
                  >
                    <time dateTime={mark.timestamp} tabIndex={0}>
                      {markTime(mark)}
                    </time>
                  </TimestampTooltip>
                </Typography>
                {(mark.type === 'event' || mark.type === 'trigger') && mark.event.message && (
                  <Typography level="body-sm">{mark.event.message}</Typography>
                )}
              </li>
            ))}
          </ul>
        </Box>
      )}
    </PanelCard>
  )
}
