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
 */
import { Tooltip } from '@mui/joy'
import type { ReactElement } from 'react'

import DateTime, { format } from '@/lib/luxon'

interface TimestampTooltipProps {
  timestamp: string
  endTimestamp?: string
  children: ReactElement
}

function formatLocalTimestamp(timestamp: string) {
  return DateTime.fromISO(timestamp, { zone: 'local', locale: 'en' }).toFormat("yyyy-MM-dd HH:mm:ss 'UTC'ZZ")
}

export function TimestampTooltip({ timestamp, endTimestamp, children }: TimestampTooltipProps) {
  const start = formatLocalTimestamp(timestamp)
  const title = endTimestamp ? `${start} – ${formatLocalTimestamp(endTimestamp)}` : start

  return (
    <Tooltip describeChild title={<>{title}</>}>
      {children}
    </Tooltip>
  )
}

interface ListTimestampProps {
  timestamp?: string
  locale: string
  mode?: 'relative' | 'absolute'
  fallback?: string
}

export default function ListTimestamp({ timestamp, locale, mode = 'relative', fallback }: ListTimestampProps) {
  if (!timestamp || timestamp.startsWith('0001-01-01')) return fallback ?? null

  return (
    <TimestampTooltip timestamp={timestamp}>
      <time dateTime={timestamp} tabIndex={0}>
        {mode === 'absolute' ? format(timestamp, locale) : DateTime.fromISO(timestamp, { locale }).toRelative()}
      </time>
    </TimestampTooltip>
  )
}
