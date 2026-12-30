/*
 * Copyright 2026 Chaos Mesh Authors.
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
import { Button, IconButton, Link, Typography } from '@mui/joy'
import { ActivityIcon, ChevronLeftIcon, ChevronRightIcon, TriangleAlertIcon, XIcon, ZoomInIcon } from 'lucide-react'
import { type CSSProperties, type MouseEvent, memo, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink } from 'react-router'

import EventText from '@/components/EventText'
import { T } from '@/components/T'

import { iconByKind } from '@/lib/byKind'
import DateTime from '@/lib/luxon'

import { PointGroup, RunBar } from './TimelineMarks'
import { type TimelineLane, type TimelinePoint, type TimelineWindow, groupPoints, position } from './timelineData'
import { describePoint, describeRun, runState, shortTime } from './timelineLabels'

interface TimelineProps {
  lanes: TimelineLane[]
  window: TimelineWindow
}

export function TimelineSummary({ lanes, window, partial }: TimelineProps & { partial: boolean }) {
  const intl = useIntl()
  const warnings = lanes.flatMap(({ id, name, warning }) => (warning ? [{ id, name, ...warning }] : []))
  const counts = new Map<string, number>()
  if (!warnings.length) {
    for (const { points, run } of lanes) {
      if (run) {
        const key = `workflow.${runState(run, window)}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      for (const { action } of points) {
        if (['Applied', 'Recovered', 'Spawned', 'Paused', 'Deleted', 'Created'].includes(action))
          counts.set(action, (counts.get(action) ?? 0) + 1)
      }
    }
  }
  return (
    <div className="timeline-summary" aria-live="polite">
      {warnings.length ? (
        <TriangleAlertIcon color="var(--joy-palette-warning-500)" size={18} />
      ) : (
        <ActivityIcon color="var(--joy-palette-primary-500)" size={18} />
      )}
      <div className="timeline-highlights">
        {partial && (
          <span>
            <T id="dashboard.timeline.partial" />
          </span>
        )}
        {warnings.length ? (
          <>
            {warnings.slice(0, 2).map(({ id, name, first, count, followup }) => {
              const seconds = followup && followup.at - first.at < 60_000
              const { label, tone } = describePoint(first, intl)
              return (
                <span key={id}>
                  {shortTime(first.at, window, seconds)} <strong>{name}</strong>{' '}
                  <strong data-tone={tone}>
                    {label}
                    {count > 1 && ` ×${count}`}
                  </strong>
                  {followup && (
                    <>
                      {' '}
                      → {shortTime(followup.at, window, seconds)} {describePoint(followup, intl).label}
                    </>
                  )}
                </span>
              )
            })}
            {warnings.length > 2 && (
              <span>
                <T id="dashboard.timeline.moreWarnings" values={{ count: warnings.length - 2 }} />
              </span>
            )}
          </>
        ) : counts.size ? (
          [...counts].map(([action, count]) => (
            <span key={action}>
              <T id={`dashboard.timeline.summary.${action}`} values={{ count }} />
            </span>
          ))
        ) : (
          <span>
            <T id="dashboard.timeline.updated" values={{ count: lanes.length }} />
          </span>
        )}
      </div>
    </div>
  )
}

interface InspectorProps {
  lane: TimelineLane
  window: TimelineWindow
  points?: TimelinePoint[]
  selected: string
  onSelect: (id: string) => void
  onClose: () => void
  onZoom?: (at: number) => void
}

function Inspector({ lane, window, points, selected, onSelect, onClose, onZoom }: InspectorProps) {
  const intl = useIntl()
  const message = (name: string) => intl.formatMessage({ id: `dashboard.timeline.${name}` })
  const stamp = (at: number) => DateTime.fromMillis(at).toFormat('yyyy-MM-dd HH:mm:ss')
  const index = points?.findIndex((point) => point.id === selected) ?? -1
  const point = points?.[index]
  const run = selected === 'run' ? lane.run : undefined
  const execution = run && describeRun(run, window, intl)
  const info = point ? describePoint(point, intl) : execution
  if (!info) return null
  const { Icon, tone } = info
  const label = execution?.status ?? info.label
  const raw = point?.event ? point.event.reason : 'created_at'
  const at = point?.at ?? Math.max(window.start, run!.start)
  const timestamp = run
    ? `${stamp(run.start)} – ${execution?.running ? message('stillRunning') : stamp(run.end!)}`
    : stamp(at)
  return (
    <div className="timeline-inspector">
      <div className="timeline-inspector-header">
        <div className="timeline-inspector-title" aria-live="polite">
          <strong data-tone={tone}>
            <Icon size={16} />
            {label}
          </strong>
          {point && raw && raw !== label && <code>{raw}</code>}
          <time>{timestamp}</time>
        </div>
        <div className="timeline-actions">
          {points && points.length > 1 && (
            <>
              <IconButton
                size="sm"
                aria-label={message('previousEvent')}
                disabled={index === 0}
                onClick={() => onSelect(points[index - 1].id)}
              >
                <ChevronLeftIcon />
              </IconButton>
              <span>
                {index + 1} / {points.length}
              </span>
              <IconButton
                size="sm"
                aria-label={message('nextEvent')}
                disabled={index === points.length - 1}
                onClick={() => onSelect(points[index + 1].id)}
              >
                <ChevronRightIcon />
              </IconButton>
            </>
          )}
          {onZoom && (
            <Button size="sm" variant="plain" startDecorator={<ZoomInIcon />} onClick={() => onZoom(at)}>
              {message('zoom')}
            </Button>
          )}
          {lane.href && (
            <Link component={RouterLink} level="body-sm" to={lane.href}>
              {message('openObject')}
            </Link>
          )}
          <IconButton size="sm" aria-label={message('close')} onClick={onClose}>
            <XIcon />
          </IconButton>
        </div>
      </div>
      <div className="timeline-message">
        {point?.event?.message ? (
          <EventText key={point.id} text={point.event.message} expandable />
        ) : (
          <>
            {lane.name}
            {execution && (
              <>
                {' '}
                · <T id="common.duration" /> {execution.duration}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

type Selection = { laneId: string; id: string }

interface RowProps {
  lane: TimelineLane
  window: TimelineWindow
  width: number
  selected?: string
  onSelect: (selection?: Selection) => void
  onZoom?: (at: number) => void
}

const TimelineRow = memo(function TimelineRow({ lane, window, width, selected, onSelect, onZoom }: RowProps) {
  const intl = useIntl()
  const { id, kind, name, namespace, run, points } = lane
  const x = (point: TimelinePoint) => position(point.at, window) * width
  const groups = groupPoints(points, window, width, intl.locale.startsWith('zh') ? 70 : 98)
  const activeGroup = selected ? groups.find((group) => group.some((p) => p.id === selected)) : undefined
  function select(markId: string) {
    if (markId === selected) return onSelect()
    onSelect({ laneId: id, id: markId })
  }
  const title = name || kind || intl.formatMessage({ id: 'dashboard.timeline.otherEvents' })
  return (
    <div className="timeline-lane" role="group" aria-label={title} data-active={Boolean(selected)}>
      <div className="timeline-resource">
        {kind ? iconByKind(kind) : <ActivityIcon />}
        <div>
          <Typography level="title-sm" title={title}>
            {title}
          </Typography>
          <Typography level="body-xs">{[kind, namespace].filter(Boolean).join(' · ')}</Typography>
        </div>
      </div>
      <div className="timeline-track">
        {run && <RunBar run={run} width={width} window={window} active={selected === 'run'} onSelect={select} />}
        {points.length > 0 && (
          <div className="timeline-points">
            {points.length > 1 && (
              <span
                className="timeline-thread"
                style={{ left: x(points[0]), width: x(points.at(-1)!) - x(points[0]) }}
              />
            )}
            {groups.map((group, i) => (
              <PointGroup
                key={group[0].id}
                points={group}
                width={width}
                window={window}
                left={i ? (x(groups[i - 1].at(-1)!) + x(group[0])) / 2 : 0}
                right={i + 1 < groups.length ? (x(group.at(-1)!) + x(groups[i + 1][0])) / 2 : width}
                active={group === activeGroup}
                onSelect={select}
              />
            ))}
          </div>
        )}
      </div>
      {selected && (
        <Inspector
          lane={lane}
          window={window}
          points={activeGroup}
          selected={selected}
          onSelect={select}
          onClose={() => onSelect()}
          onZoom={onZoom}
        />
      )}
    </div>
  )
})

function axisTicks(window: TimelineWindow, width: number) {
  const hours = (window.end - window.start) / 3600000
  const sections =
    hours === 168 && width >= 460 ? 7 : hours === 0.25 || hours === 6 || hours === 72 ? 3 : width < 360 ? 2 : 4
  return Array.from({ length: sections + 1 }, (_, i) => {
    const at = window.start + ((window.end - window.start) * i) / sections
    const endTick = i === 0 || i === sections
    if (hours > 24) return DateTime.fromMillis(at).toFormat('M/d')
    const format =
      hours === 24 && endTick && width >= 480 ? 'M/d HH:mm' : hours < 1 && width >= 340 ? 'HH:mm:ss' : 'HH:mm'
    return DateTime.fromMillis(at).toFormat(format)
  })
}

export default function TimelineBoard({ lanes, window, onZoom }: TimelineProps & { onZoom?: (at: number) => void }) {
  const axis = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLSpanElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const heading = useId()
  const [width, setWidth] = useState(0)
  const [selection, setSelection] = useState<Selection>()
  const selectedAt =
    selection &&
    lanes.find((lane) => lane.id === selection.laneId)?.points.find((point) => point.id === selection.id)?.at

  useLayoutEffect(() => {
    const scale = axis.current!
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(scale)
    setWidth(scale.getBoundingClientRect().width)
    return () => observer.disconnect()
  }, [])

  // Move the shared cursor without rendering every lane on each pointer event.
  const showTime = useCallback(
    (at?: number) => {
      const label = cursor.current!
      label.hidden = at === undefined
      if (at === undefined) {
        board.current!.style.removeProperty('--cursor-x')
        return
      }
      const x = position(at, window) * width
      board.current!.style.setProperty('--cursor-x', x + 'px')
      label.textContent = shortTime(at, window, true)
    },
    [window, width],
  )

  useLayoutEffect(() => {
    showTime(selectedAt)
    if (selection) board.current?.querySelector('.timeline-inspector')?.scrollIntoView({ block: 'nearest' })
  }, [selection, selectedAt, showTime])

  const select = useCallback((next?: Selection) => {
    if (!next)
      board.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus({ preventScroll: true })
    setSelection(next)
  }, [])

  function aim(event: MouseEvent<HTMLDivElement>) {
    const x = event.clientX - axis.current!.getBoundingClientRect().left
    if (x < 0 || x > width || (event.target as Element).closest('.timeline-inspector')) return showTime(selectedAt)
    showTime(window.start + ((window.end - window.start) * x) / width)
  }
  const ticks = axisTicks(window, width)
  return (
    <div
      className="timeline-board"
      ref={board}
      role="region"
      tabIndex={0}
      aria-labelledby={heading}
      onMouseMove={aim}
      onMouseLeave={() => showTime(selectedAt)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && selection) {
          event.preventDefault()
          select()
        }
      }}
      style={{ '--step': `${100 / (ticks.length - 1)}%` } as CSSProperties}
    >
      <div className="timeline-axis">
        <span id={heading}>
          <T id="dashboard.timeline.resources" values={{ count: lanes.length }} />
        </span>
        <div className="timeline-scale" ref={axis} aria-hidden>
          {ticks.map((tick, i) => (
            <span key={i} className="timeline-tick" style={{ left: `${(100 * i) / (ticks.length - 1)}%` }}>
              {tick}
            </span>
          ))}
          <span className="timeline-cursor" ref={cursor} hidden />
        </div>
      </div>
      {width > 0 &&
        lanes.map((lane) => (
          <TimelineRow
            key={lane.id}
            lane={lane}
            window={window}
            width={width}
            selected={selection?.laneId === lane.id ? selection.id : undefined}
            onSelect={select}
            onZoom={onZoom}
          />
        ))}
    </div>
  )
}
