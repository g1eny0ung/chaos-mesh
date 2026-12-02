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

export type TimelineKind = 'workflow' | 'schedule' | 'experiment' | 'event'
export type TimelineWindow = { start: number; end: number }
export type TimelineMark = { id: string; at: number; timestamp: string } & (
  | { type: 'created' | 'started' }
  | { type: 'interval'; end: number; endTimestamp?: string; ongoing: boolean }
  | { type: 'event' | 'trigger'; event: CoreEvent }
)
export type TimelineLane = {
  id: string
  kind: TimelineKind
  name?: string
  namespace?: string
  status?: string
  marks: TimelineMark[]
}

type TimelineInput = {
  experiments?: TypesExperiment[]
  schedules?: TypesSchedule[]
  workflows?: CoreWorkflowMeta[]
  events?: CoreEvent[]
  window: TimelineWindow
}

function timestamp(value?: string) {
  if (!value || value.startsWith('0001-01-01')) return undefined
  const at = Date.parse(value)
  return Number.isFinite(at) ? { at, timestamp: value } : undefined
}

const kindOrder: Record<TimelineKind, number> = { workflow: 0, schedule: 1, experiment: 2, event: 3 }

export function buildTimeline({
  experiments = [],
  schedules = [],
  workflows = [],
  events = [],
  window,
}: TimelineInput): TimelineLane[] {
  const objects = new Map<string, TimelineLane>()
  const other: TimelineLane = { id: 'other-events', kind: 'event', marks: [] }

  function addObject(kind: Exclude<TimelineKind, 'event'>, object: TypesExperiment | TypesSchedule | CoreWorkflowMeta) {
    if (!object.uid) return
    const lane: TimelineLane = {
      id: object.uid,
      kind,
      name: object.name,
      namespace: object.namespace,
      status: object.status,
      marks: [],
    }
    objects.set(lane.id, lane)
    return lane
  }

  for (const workflow of workflows) {
    const lane = addObject('workflow', workflow)
    const start = timestamp(workflow.created_at)
    if (!lane || !start) continue

    const completedAt = timestamp(workflow.end_time)
    const ongoing =
      completedAt === undefined && workflow.status === 'running' && timestamp(workflow.finish_time) === undefined
    const end = ongoing ? window.end : completedAt?.at
    if (end !== undefined && end >= start.at) {
      lane.marks.push({
        id: 'interval',
        type: 'interval',
        ...start,
        end,
        endTimestamp: completedAt?.timestamp,
        ongoing,
      })
    } else {
      lane.marks.push({ id: 'started', type: 'started', ...start })
    }
  }

  for (const [kind, objectsOfKind] of [
    ['schedule', schedules],
    ['experiment', experiments],
  ] as const) {
    for (const object of objectsOfKind) {
      const lane = addObject(kind, object)
      const start = timestamp(object.created_at)
      if (lane && start) lane.marks.push({ id: 'created', type: 'created', ...start })
    }
  }

  const seenEventIds = new Set<number>()
  events.forEach((event, index) => {
    const start = timestamp(event.created_at)
    if (!start || (event.id !== undefined && seenEventIds.has(event.id))) return
    if (event.id !== undefined) seenEventIds.add(event.id)
    const lane = objects.get(event.object_id ?? '') ?? other
    const isTrigger = event.reason === 'Spawned' && (lane.kind === 'schedule' || event.kind === 'Schedule')
    lane.marks.push({
      id: `event-${event.id ?? `row-${index}`}`,
      type: isTrigger ? 'trigger' : 'event',
      ...start,
      event,
    })
  })

  const lanes = [...objects.values(), other]
  for (const lane of lanes) {
    lane.marks = lane.marks
      .filter((mark) => mark.at <= window.end && (mark.type === 'interval' ? mark.end : mark.at) >= window.start)
      .sort((a, b) => a.at - b.at)
  }

  return lanes
    .filter((lane) => lane.marks.length > 0)
    .sort(
      (a, b) =>
        kindOrder[a.kind] - kindOrder[b.kind] ||
        b.marks[b.marks.length - 1].at - a.marks[a.marks.length - 1].at ||
        a.id.localeCompare(b.id),
    )
}
