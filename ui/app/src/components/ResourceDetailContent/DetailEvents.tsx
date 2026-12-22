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
 */
import type { CoreEvent } from '@/openapi/index.schemas'
import { useSettingStore } from '@/zustand/setting'
import { useSystemStore } from '@/zustand/system'
import { Box } from '@mui/joy'
import { memo, useEffect, useRef, useState } from 'react'

import EventText from '@/components/EventText'
import ListTimestamp from '@/components/ListTimestamp'

import { iconByKind } from '@/lib/byKind'

const batchSize = 32

const EventRow = memo(function EventRow({
  event,
  lang,
  eventTimeFormat,
  showNodeName,
}: {
  event: CoreEvent
  lang: string
  eventTimeFormat: 'relative' | 'absolute'
  showNodeName: boolean
}) {
  const label = [event.kind, event.type].filter(Boolean).join(' · ')
  return (
    <li>
      <Box
        component="span"
        role="img"
        aria-label={label}
        title={label}
        sx={{ color: event.type === 'Warning' ? 'warning.plainColor' : 'primary.plainColor' }}
      >
        {iconByKind(event.kind)}
      </Box>
      <div>
        <header>
          <strong>{event.reason || event.type}</strong>
          <ListTimestamp timestamp={event.created_at} locale={lang} mode={eventTimeFormat} />
        </header>
        {showNodeName && event.kind === 'WorkflowNode' && event.name && <div>{event.name}</div>}
        {event.message && <EventText text={event.message} expandable />}
      </div>
    </li>
  )
})

export default function DetailEvents({ events, showNodeName = true }: { events: CoreEvent[]; showNodeName?: boolean }) {
  const lang = useSystemStore((state) => state.lang)
  const eventTimeFormat = useSettingStore((state) => state.eventTimeFormat)
  const list = useRef<HTMLOListElement>(null)
  const [limit, setLimit] = useState(batchSize)

  // The API returns up to 999 events. Mount more rows as the end comes into view.
  useEffect(() => {
    const last = list.current?.lastElementChild
    if (!last || limit >= events.length) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLimit((n) => n + batchSize)
      },
      { root: list.current?.parentElement, rootMargin: '240px 0px' },
    )
    observer.observe(last)
    return () => observer.disconnect()
  }, [limit, events])

  return (
    <Box
      ref={list}
      component="ol"
      sx={{
        p: 0,
        m: 0,
        color: 'text.secondary',
        fontSize: '0.8125rem',
        lineHeight: 1.5,
        overflowWrap: 'anywhere',
        '& li': {
          display: 'grid',
          gridTemplateColumns: '1rem minmax(0, 1fr)',
          columnGap: 1,
          py: showNodeName ? 1 : 1.5,
        },
        '& li:first-of-type': { pt: 0.25 },
        '& li + li': { borderTop: '1px solid', borderColor: 'divider' },
        '& svg': { fontSize: 16, color: 'inherit', verticalAlign: 'top', mt: '2px' },
        '& header': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 1,
          mb: showNodeName ? 0 : 0.375,
        },
        '& strong': { color: 'text.primary', fontWeight: 'lg' },
        '& time': { ml: 'auto', fontSize: 'xs', fontVariantNumeric: 'tabular-nums' },
      }}
    >
      {events.slice(0, limit).map((event) => (
        <EventRow
          key={event.id}
          event={event}
          lang={lang}
          eventTimeFormat={eventTimeFormat}
          showNodeName={showNodeName}
        />
      ))}
    </Box>
  )
}
