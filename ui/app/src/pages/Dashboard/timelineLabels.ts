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
import {
  CircleCheckIcon,
  CircleDotIcon,
  CirclePauseIcon,
  CirclePlayIcon,
  CirclePlusIcon,
  CircleXIcon,
  TimerIcon,
  Trash2Icon,
  TriangleAlertIcon,
  ZapIcon,
} from 'lucide-react'
import type { IntlShape } from 'react-intl'

import { statusInfo } from '@/components/StatusLabel/status'

import DateTime from '@/lib/luxon'

import type { TimelinePoint, TimelineWindow, WorkflowRun } from './timelineData'

const actions = {
  Created: [CirclePlusIcon, 'neutral'],
  Started: [CirclePlayIcon, 'primary'],
  Applied: [ZapIcon, 'primary'],
  Recovered: [CircleCheckIcon, 'success'],
  TimeUp: [TimerIcon, 'neutral'],
  Paused: [CirclePauseIcon, 'neutral'],
  Deleted: [Trash2Icon, 'neutral'],
  Spawned: [CircleDotIcon, 'primary'],
  MissSchedule: [TriangleAlertIcon, 'warning'],
  Forbid: [TriangleAlertIcon, 'warning'],
  ApplyFailed: [CircleXIcon, 'danger'],
  RecoverFailed: [CircleXIcon, 'danger'],
  Failed: [CircleXIcon, 'danger'],
  Updated: [CircleDotIcon, 'neutral'],
  FinalizerInited: [CircleDotIcon, 'neutral'],
  WorkflowAccomplished: [CircleCheckIcon, 'success'],
  NodeAccomplished: [CircleCheckIcon, 'success'],
  EntryCreated: [CirclePlusIcon, 'neutral'],
  NodesCreated: [CirclePlusIcon, 'neutral'],
  Event: [CircleDotIcon, 'neutral'],
} as const

export function describePoint(point: TimelinePoint, intl: IntlShape) {
  const { action, warning } = point
  const known = Object.hasOwn(actions, action)
  const [Icon, tone] = known ? actions[action as keyof typeof actions] : actions.Event
  const label = known ? intl.formatMessage({ id: `dashboard.timeline.action.${action}` }) : action
  return {
    label,
    Icon: warning && tone !== 'danger' ? TriangleAlertIcon : Icon,
    tone: warning && tone !== 'danger' ? 'warning' : tone,
  }
}

export function shortTime(at: number, window: TimelineWindow, seconds = false) {
  const day = window.end - window.start >= 86400000 ? 'M/d ' : ''
  return DateTime.fromMillis(at).toFormat(day + (seconds ? 'HH:mm:ss' : 'HH:mm'))
}

export function runState(run: WorkflowRun, window: TimelineWindow) {
  if (run.end === undefined || run.end > window.end) return 'running'
  return run.failed ? 'failed' : 'finished'
}

export function describeRun(run: WorkflowRun, window: TimelineWindow, intl: IntlShape) {
  const state = runState(run, window)
  const running = state === 'running'
  const finishedAt = Math.min(run.end ?? window.end, window.end)
  const seconds = (finishedAt - run.start) / 1000
  const unit = seconds < 60 ? 'second' : seconds < 3600 ? 'minute' : 'hour'
  const duration = intl.formatNumber(seconds / (unit === 'hour' ? 3600 : unit === 'minute' ? 60 : 1), {
    style: 'unit',
    unit,
    maximumFractionDigits: 1,
  })
  const { id, color: tone, Icon } = statusInfo(state)
  const status = intl.formatMessage({ id })
  const label =
    run.start < window.start
      ? running
        ? intl.formatMessage({ id: 'dashboard.timeline.throughout' })
        : `${shortTime(finishedAt, window)} ${status}`
      : `${status} · ${duration}`
  return { label, status, duration, running, tone, Icon }
}
