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
import { type IntlShape, useIntl } from 'react-intl'

import { type TimelinePoint, type TimelineWindow, type WorkflowRun, isMaintenance, position } from './timelineData'
import { describePoint, describeRun, shortTime } from './timelineLabels'

// Keep labels centered on their time, shifting only at the track edges.
function labelStyle(center: number, width: number) {
  return {
    left: center,
    transform: `translateX(clamp(${-center}px, -50%, calc(${width - center}px - 100%)))`,
  }
}

function hitArea(left: number, right: number, center: number, preferred: number) {
  const hitWidth = Math.min(right - left, preferred)
  const hitStart = Math.max(left, Math.min(right - hitWidth, center - hitWidth / 2))
  return { hitWidth, hitStart }
}

interface MarkProps {
  window: TimelineWindow
  width: number
  active: boolean
  onSelect: (id: string) => void
}

export function RunBar({ run, window, width, active, onSelect }: MarkProps & { run: WorkflowRun }) {
  const intl = useIntl()
  const { label, tone, Icon, running } = describeRun(run, window, intl)
  const left = position(run.start, window) * width
  const right = position(run.end ?? window.end, window) * width
  const small = right - left < 160
  const tiny = right - left < 16
  const center = (left + right) / 2
  const { hitWidth, hitStart } = hitArea(0, width, center, Math.max(176, right - left))
  return (
    <button
      type="button"
      className="timeline-run"
      data-tone={tone}
      data-small={small}
      style={{ left: hitStart, width: hitWidth }}
      aria-expanded={active}
      onClick={() => onSelect('run')}
    >
      {tiny ? (
        <span className="timeline-glyph" style={{ left: center - hitStart }}>
          <Icon />
        </span>
      ) : (
        <span className="timeline-bar" data-running={running} style={{ left: left - hitStart, width: right - left }} />
      )}
      <span className="timeline-run-label" style={labelStyle(center - hitStart, hitWidth)}>
        {!tiny && <Icon />}
        {label}
      </span>
    </button>
  )
}

function describeSequence(points: TimelinePoint[], intl: IntlShape, compact: boolean) {
  const sequence: { point: TimelinePoint; count: number }[] = []
  for (const point of points) {
    const last = sequence.at(-1)
    if (last && last.point.action === point.action && last.point.warning === point.warning) last.count++
    else sequence.push({ point, count: 1 })
  }

  // In a short burst, prefer the injection and its outcome over simultaneous controller steps.
  const steps = compact
    ? sequence.filter(({ point }, i) => {
        const previous = sequence[i - 1]?.point
        if (point.action === 'Started' && previous?.action === 'Created' && previous.at === point.at) return false
        if (point.action === 'TimeUp' && sequence[i + 1]?.point.action === 'Recovered') return false
        return true
      })
    : sequence
  const warning = steps.findIndex((step) => step.point.warning)
  const indexes =
    steps.length <= 5
      ? steps.map((_, i) => i)
      : [0, ...(warning > 0 && warning < steps.length - 1 ? [warning] : []), steps.length - 1]
  return indexes.map((index, i) => {
    const { point, count } = steps[index]
    const skipped = i > 0 && index > indexes[i - 1] + 1
    const { label, tone } = describePoint(point, intl)
    return { tone, skipped, text: count > 1 ? `${label} ×${count}` : label }
  })
}

interface PointGroupProps extends MarkProps {
  points: TimelinePoint[]
  left: number
  right: number
}

export function PointGroup({ points, window, width, left, right, active, onSelect }: PointGroupProps) {
  const intl = useIntl()
  const x = (point: TimelinePoint) => position(point.at, window) * width
  const main = points.filter((point) => !isMaintenance(point))
  const visible = main.length ? main : points
  const first = visible[0]
  const last = visible.at(-1)!
  const focus = visible.find((p) => p.warning) ?? last
  const { Icon, tone } = describePoint(focus, intl)
  const sequence = describeSequence(visible, intl, right - left < 360)
  const label = sequence.map((item) => item.text).join(' → ')
  const seconds = first.at !== last.at && last.at - first.at < 60_000 && right - left >= 145
  const start = shortTime(first.at, window, seconds)
  const end = shortTime(last.at, window, seconds)
  const time = start === end ? start : `${start} – ${end}`
  const center = (x(first) + x(last)) / 2
  const spread = x(last) - x(first) > 16
  const caption = sequence.length === 1 && label.length < 20 ? 128 : Math.min(380, Math.max(220, sequence.length * 84))
  const { hitWidth, hitStart } = hitArea(left, right, center, Math.max(caption, x(last) - x(first) + 32))
  const pins: TimelinePoint[] = []
  for (const point of visible) {
    const previous = pins.at(-1)
    if (!previous || x(point) - x(previous) >= 7) pins.push(point)
    else if (!previous.warning && (point.warning || point.at === previous.at)) pins[pins.length - 1] = point
  }

  return (
    <button
      type="button"
      className="timeline-point"
      aria-expanded={active}
      aria-label={`${label}, ${time}`}
      title={`${label} · ${time}`}
      style={{ left: hitStart, width: hitWidth }}
      onClick={(event) => {
        if (!event.detail || !spread) return onSelect(focus.id)
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientY - rect.top > 32) return onSelect(focus.id)
        const at = event.clientX - rect.left + hitStart
        const nearest = pins.reduce((a, b) => (Math.abs(x(a) - at) <= Math.abs(x(b) - at) ? a : b))
        onSelect(Math.abs(x(nearest) - at) < 10 ? nearest.id : focus.id)
      }}
    >
      {spread ? (
        pins.map((point) => (
          <span
            className="timeline-pin"
            key={point.id}
            data-tone={describePoint(point, intl).tone}
            style={{ left: x(point) - hitStart }}
          />
        ))
      ) : (
        <span className="timeline-glyph" data-tone={tone} style={{ left: x(focus) - hitStart }}>
          <Icon />
        </span>
      )}
      <span className="timeline-point-label" style={labelStyle(center - hitStart, hitWidth)}>
        <span className="timeline-sequence">
          {sequence.map(({ tone, text, skipped }, index) => (
            <span key={index}>
              {index > 0 && <span className="timeline-arrow">{skipped ? ' → … → ' : ' → '}</span>}
              <span data-tone={tone}>{text}</span>
            </span>
          ))}
        </span>
        <time>{time}</time>
      </span>
    </button>
  )
}
