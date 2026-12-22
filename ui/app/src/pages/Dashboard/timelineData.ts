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
import type { CoreEvent, CoreWorkflowMeta, TypesExperiment, TypesSchedule } from '@/openapi/index.schemas'

export type TimelineWindow = { start: number; end: number }
export type TimelinePoint = {
  id: string
  at: number
  action: string
  warning: boolean
  event?: CoreEvent
}
export type WorkflowRun = { start: number; end?: number; failed: boolean }
export type TimelineLane = {
  id: string
  name?: string
  kind?: string
  namespace?: string
  href?: string
  run?: WorkflowRun
  warning?: { first: TimelinePoint; count: number; followup?: TimelinePoint }
  points: TimelinePoint[]
}

interface TimelineInput {
  experiments?: TypesExperiment[]
  schedules?: TypesSchedule[]
  workflows?: CoreWorkflowMeta[]
  events: CoreEvent[]
  window: TimelineWindow
}

function timestamp(value?: string) {
  if (!value || value.startsWith('0001-01-01')) return
  const at = Date.parse(value)
  if (Number.isFinite(at)) return at
}

function eventAction({ reason, message }: CoreEvent) {
  // Failed also covers updates to the resource itself.
  if (reason === 'Failed') {
    if (message?.startsWith('Failed to apply chaos')) return 'ApplyFailed'
    if (message?.startsWith('Failed to recover chaos')) return 'RecoverFailed'
  }
  return reason || 'Event'
}

export function buildTimeline({ experiments = [], schedules = [], workflows = [], events, window }: TimelineInput) {
  const lanes = new Map<string, TimelineLane>()
  const inRange = (time: number) => time >= window.start && time <= window.end

  function addObject(object: TypesExperiment | TypesSchedule | CoreWorkflowMeta, route: string, kind?: string) {
    if (!object.uid) return
    const lane: TimelineLane = {
      id: object.uid,
      kind,
      name: object.name,
      namespace: object.namespace,
      href: `/${route}/${object.uid}`,
      points: [],
    }
    lanes.set(lane.id, lane)
    return lane
  }

  for (const workflow of workflows) {
    const lane = addObject(workflow, 'workflows', 'Workflow')
    const start = timestamp(workflow.created_at)
    if (!lane || start === undefined || start > window.end) continue

    // finish_time is deletion, not completion of the workflow.
    const end = timestamp(workflow.end_time)
    const running = workflow.status === 'running' && timestamp(workflow.finish_time) === undefined
    const overlaps = end !== undefined && end >= start && end >= window.start
    if (overlaps || (end === undefined && running)) {
      lane.run = { start, end, failed: workflow.status === 'failed' }
    } else if (inRange(start)) {
      lane.points.push({ id: 'created', at: start, action: 'Started', warning: false })
    }
  }

  for (const [route, resources] of [
    ['schedules', schedules],
    ['experiments', experiments],
  ] as const) {
    for (const object of resources) {
      const lane = addObject(object, route, route === 'schedules' ? 'Schedule' : object.kind)
      const at = timestamp(object.created_at)
      if (lane && at !== undefined && inRange(at)) {
        lane.points.push({ id: 'created', at, action: 'Created', warning: false })
      }
    }
  }

  const seen = new Set<string>()
  events.forEach((event, index) => {
    const at = timestamp(event.created_at)
    const pointId = `event-${event.id ?? `row-${index}`}`
    if (at === undefined || !inRange(at) || seen.has(pointId)) return
    seen.add(pointId)

    // Archived resources and workflow nodes may only appear in the event stream.
    const { name, namespace, kind } = event
    const id = event.object_id || [namespace, kind, name].join('/')
    let lane = lanes.get(id)
    if (!lane) {
      lane = { id, name, namespace, kind, points: [] }
      lanes.set(id, lane)
    }
    lane.points.push({
      id: pointId,
      at,
      action: eventAction(event),
      warning: event.type === 'Warning' || event.reason === 'Failed' || event.reason === 'MissSchedule',
      event,
    })
  })

  const visible = [...lanes.values()].filter((lane) => lane.run || lane.points.length)
  for (const lane of visible) {
    const { points } = lane
    // Events are paged newest first, with ID as the tie breaker.
    points.sort((a, b) => a.at - b.at || (a.event?.id ?? 0) - (b.event?.id ?? 0))

    for (const point of points) {
      if (point.warning) {
        const previous = lane.warning
        if (previous && !previous.followup && previous.first.action === point.action) previous.count++
        else lane.warning = { first: point, count: 1 }
      } else if (lane.warning && !isMaintenance(point)) {
        lane.warning.followup ??= point
      }
    }
  }
  const lastActivity = (lane: TimelineLane) =>
    Math.max(lane.points.at(-1)?.at ?? 0, lane.run ? Math.min(window.end, lane.run.end ?? window.end) : 0)
  visible.sort(
    (a, b) =>
      (b.warning?.first.at ?? 0) - (a.warning?.first.at ?? 0) ||
      lastActivity(b) - lastActivity(a) ||
      a.id.localeCompare(b.id),
  )
  return { lanes: visible, eventCount: seen.size }
}

export function position(time: number, window: TimelineWindow) {
  return Math.max(0, Math.min(1, (time - window.start) / (window.end - window.start)))
}

export function isMaintenance(point: TimelinePoint) {
  return !point.warning && (point.action === 'Updated' || point.action === 'FinalizerInited')
}

// Cluster only when adjacent labels would collide. Keep every event for the inspector.
export function groupPoints(points: TimelinePoint[], window: TimelineWindow, width: number, spacing: number) {
  const groups: TimelinePoint[][] = []
  let previous = -Infinity
  for (const point of points) {
    const x = position(point.at, window) * width
    const center = Math.max(spacing / 2, Math.min(width - spacing / 2, x))
    if (center - previous < spacing) groups.at(-1)!.push(point)
    else groups.push([point])
    previous = center
  }
  return groups
}
