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
import DateTime, { format } from '@/lib/luxon'

const hours = { lastHour: 1, lastDay: 24, last7Days: 168 }
export const presets = ['allTime', 'lastHour', 'lastDay', 'last7Days'] as const
export type Bounds = { start: string; end: string }
export type EventRange = (typeof presets)[number] | Bounds

export function timeBounds(range: EventRange): Bounds | undefined {
  if (range === 'allTime') return
  if (typeof range !== 'string') return range
  const end = DateTime.utc().startOf('second')
  return { start: end.minus({ hours: hours[range] }).toISO(), end: end.toISO() }
}

// A local clock time can occur twice during a DST change. Keep untouched instants exact.
export function parseTime(text: string, original?: string) {
  if (original && text === format(original)) return DateTime.fromISO(original)
  const value = text.trim().replace('T', ' ')
  const date = DateTime.fromISO(value.replace(' ', 'T'))
  const pattern = value.length === 16 ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd HH:mm:ss'
  if (date.isValid && date.toFormat(pattern) === value) return date
}

export function readTimeRange(search: URLSearchParams): EventRange {
  const start = DateTime.fromISO(search.get('start') ?? '', { zone: 'utc' })
  const end = DateTime.fromISO(search.get('end') ?? '', { zone: 'utc' })
  if (start.isValid && end.isValid && start <= end) {
    return { start: start.toISO(), end: end.toISO() }
  }
  return presets.find((preset) => preset === search.get('range')) ?? 'allTime'
}
