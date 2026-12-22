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
import type { CoreWorkflowStatus, StatusChaosStatus, StatusScheduleStatus } from '@/openapi/index.schemas'
import {
  ArchiveIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CirclePauseIcon,
  CirclePlayIcon,
  CircleQuestionMarkIcon,
  HourglassIcon,
} from 'lucide-react'

const resourceStatuses = {
  experiments: ['running', 'injecting', 'paused', 'finished', 'deleting'],
  schedules: ['running', 'paused'],
  workflows: ['running', 'failed', 'finished', 'unknown'],
} satisfies {
  experiments: StatusChaosStatus[]
  schedules: StatusScheduleStatus[]
  workflows: CoreWorkflowStatus[]
}

export type Resource = keyof typeof resourceStatuses
export type Status = StatusChaosStatus | StatusScheduleStatus | CoreWorkflowStatus | 'archived'

export function statusOptions(resource: Resource, includeUnknown: boolean) {
  const options: Status[] = resourceStatuses[resource]
  return includeUnknown && !options.includes('unknown') ? [...options, 'unknown' as const] : options
}

const indicators = {
  running: { Icon: CirclePlayIcon, color: 'primary' },
  injecting: { Icon: HourglassIcon, color: 'neutral' },
  paused: { Icon: CirclePauseIcon, color: 'warning' },
  finished: { Icon: CircleCheckIcon, color: 'success' },
  deleting: { Icon: HourglassIcon, color: 'neutral' },
  failed: { Icon: CircleAlertIcon, color: 'danger' },
  archived: { Icon: ArchiveIcon, color: 'neutral' },
  unknown: { Icon: CircleQuestionMarkIcon, color: 'neutral' },
} as const

export function statusInfo(status: Status = 'unknown', schedule = false) {
  const id = schedule && status === 'running' ? 'status.enabled' : `status.${status}`
  return { ...indicators[status], id }
}
