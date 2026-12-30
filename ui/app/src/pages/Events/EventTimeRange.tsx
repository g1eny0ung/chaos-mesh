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
  Box,
  Button,
  Divider,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Modal,
  Sheet,
  Stack,
  Typography,
} from '@mui/joy'
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, ChevronsUpDownIcon } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { T } from '@/components/T'

import DateTime, { format } from '@/lib/luxon'
import useMediaQuery from '@/lib/useMediaQuery'

import { type Bounds, type EventRange, parseTime, presets } from './timeRange'

interface RangeProps {
  value: EventRange
  appliedRange?: Bounds
  onChange: (range: EventRange) => void
}

function RangeLabel({ start, end }: Bounds) {
  const from = DateTime.fromISO(start)
  const to = DateTime.fromISO(end)
  const clock = from.offset === to.offset ? 'HH:mm:ss' : 'HH:mm:ss ZZ'
  return (
    <>
      <time dateTime={start}>
        {from.toISODate()} <span>{from.toFormat(clock)} –</span>
      </time>{' '}
      <time dateTime={end}>
        {!from.hasSame(to, 'day') && `${to.toISODate()} `}
        <span>{to.toFormat(clock)}</span>
      </time>
    </>
  )
}

function parseRange(fields: Bounds, initial?: Bounds) {
  const start = parseTime(fields.start, initial?.start)
  const end = parseTime(fields.end, initial?.end)
  if (!start || !end) return { start, end, invalid: 'invalidTime' } as const
  return { start, end, invalid: start > end ? 'invalidRange' : null } as const
}

function RangePanel({ value, appliedRange: initial, onChange, onClose }: RangeProps & { onClose: () => void }) {
  const intl = useIntl()
  const today = DateTime.local()
  const [fields, setFields] = useState<Bounds>(() => ({
    start: initial ? format(initial.start) : today.startOf('day').toFormat('yyyy-MM-dd HH:mm:ss'),
    end: initial ? format(initial.end) : today.endOf('day').toFormat('yyyy-MM-dd HH:mm:ss'),
  }))
  const [active, setActive] = useState<keyof Bounds>('start')
  const { start, end, invalid } = parseRange(fields, initial)
  const [cursor, setCursor] = useState<DateTime>(start ?? today)
  const focusDay = useRef<HTMLButtonElement>(null)
  const errorId = useId()
  const from = start?.toISODate()
  const to = end?.toISODate()
  const current = cursor.toISODate()
  const todayDate = today.toISODate()
  const { year, month } = cursor
  const calendar = useMemo(() => {
    const firstOfMonth = DateTime.local(year, month, 1, { locale: intl.locale })
    const first = firstOfMonth.startOf('week', { useLocaleWeeks: true })
    return {
      title: firstOfMonth.toLocaleString({ year: 'numeric', month: 'long' }),
      weekdays: Array.from({ length: 7 }, (_, i) => first.plus({ days: i }).toFormat('ccc')),
      days: Array.from({ length: 42 }, (_, i) => {
        const day = first.plus({ days: i })
        return { day, date: day.toISODate()!, label: day.toLocaleString(DateTime.DATE_FULL) }
      }),
    }
  }, [intl.locale, year, month])

  function edit(field: keyof Bounds, text: string) {
    setFields({ ...fields, [field]: text })
    const date = parseTime(text)
    if (date) setCursor(date)
  }

  function focusDate(day: DateTime) {
    setCursor(day)
    requestAnimationFrame(() => focusDay.current?.focus())
  }

  function chooseDay(day: DateTime) {
    const time = active === 'start' ? start : end
    const clock = time?.toFormat('HH:mm:ss') ?? (active === 'start' ? '00:00:00' : '23:59:59')
    setFields({ ...fields, [active]: `${day.toISODate()} ${clock}` })
    focusDate(day)
    setActive(active === 'start' ? 'end' : 'start')
  }

  function moveDay(event: KeyboardEvent) {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    const days = moves[event.key]
    const months = event.key === 'PageUp' ? -1 : event.key === 'PageDown' ? 1 : 0
    if (!days && !months) return
    event.preventDefault()
    focusDate(cursor.plus({ days, months }))
  }

  return (
    <Stack
      component="form"
      spacing={{ xs: 1, sm: 1.5 }}
      onSubmit={(event) => {
        event.preventDefault()
        if (invalid) return
        onChange({ start: start.toUTC().toISO()!, end: end.toUTC().toISO()! })
      }}
      sx={{ p: 1.5, color: 'text.primary', bgcolor: 'background.popup', fontVariantNumeric: 'tabular-nums' }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, auto)',
          gap: 0.5,
          '@media (max-width: 440px)': { gridTemplateColumns: 'repeat(2, 1fr)' },
        }}
      >
        {presets.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={value === item ? 'soft' : 'plain'}
            color={value === item ? 'primary' : 'neutral'}
            aria-pressed={value === item}
            sx={{ px: 0.75 }}
            onClick={() => onChange(item)}
          >
            <T id={`timeRange.${item}`} />
          </Button>
        ))}
      </Box>
      <Divider />
      <Box>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
          <Typography level="title-sm" fontWeight="lg">
            <T id="timeRange.custom" />
          </Typography>
          <Typography level="body-xs">{today.zoneName}</Typography>
        </Stack>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
          {(['start', 'end'] as const).map((field) => (
            <FormControl
              key={field}
              size="sm"
              sx={{
                flex: '1 1 11rem',
                minWidth: 0,
                '@media (max-width: 26rem)': {
                  display: 'grid',
                  gridTemplateColumns: '4rem minmax(0, 1fr)',
                  '& label': { alignSelf: 'center', mb: 0 },
                },
              }}
            >
              <FormLabel sx={{ color: active === field ? 'primary.plainColor' : 'text.secondary' }}>
                <T id={`events.filters.${field}`} />
                {start && end && start.offset !== end.offset && (field === 'start' ? start : end).toFormat(" 'UTC'ZZ")}
              </FormLabel>
              <Input
                name={field}
                value={fields[field]}
                placeholder="YYYY-MM-DD HH:mm:ss"
                autoComplete="off"
                slotProps={{ input: { 'aria-describedby': invalid ? errorId : undefined } }}
                error={field === 'start' ? !start : !end || invalid === 'invalidRange'}
                onFocus={() => {
                  setActive(field)
                  const date = field === 'start' ? start : end
                  if (date) setCursor(date)
                }}
                onChange={(event) => edit(field, event.target.value)}
                sx={{
                  fontVariantNumeric: 'tabular-nums',
                  borderColor: active === field && !invalid ? 'primary.outlinedBorder' : undefined,
                }}
              />
            </FormControl>
          ))}
        </Stack>
        {invalid && (
          <Typography id={errorId} role="alert" level="body-xs" color="danger" sx={{ mt: 0.75 }}>
            <T id={`events.filters.${invalid}`} />
          </Typography>
        )}
      </Box>
      <Box>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <IconButton
            type="button"
            size="sm"
            aria-label={intl.formatMessage({ id: 'events.filters.previousMonth' })}
            onClick={() => setCursor(cursor.minus({ months: 1 }))}
          >
            <ChevronLeftIcon />
          </IconButton>
          <Typography level="title-sm" fontWeight="lg" aria-live="polite">
            {calendar.title}
          </Typography>
          <IconButton
            type="button"
            size="sm"
            aria-label={intl.formatMessage({ id: 'events.filters.nextMonth' })}
            onClick={() => setCursor(cursor.plus({ months: 1 }))}
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
        <Box
          role="group"
          aria-label={intl.formatMessage({ id: `events.filters.${active}` })}
          onKeyDown={moveDay}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            textAlign: 'center',
            rowGap: { xs: '1px', sm: '2px' },
            '& button': {
              border: 0,
              height: { xs: 32, sm: 34 },
              font: 'inherit',
              fontSize: 'sm',
              cursor: 'pointer',
              color: 'text.primary',
              bgcolor: 'transparent',
              borderRadius: 'sm',
              '&[data-outside="true"]': { color: 'text.tertiary' },
              '&[aria-current="date"]': {
                color: 'primary.plainColor',
                fontWeight: 'lg',
                boxShadow: 'inset 0 0 0 1px var(--joy-palette-primary-outlinedBorder)',
              },
              '&[data-within="true"]': { bgcolor: 'primary.softBg', color: 'primary.softColor', borderRadius: 0 },
              '&:hover': { bgcolor: 'primary.softHoverBg', color: 'primary.softColor' },
              '&[aria-pressed="true"]': { bgcolor: 'primary.solidBg', color: 'primary.solidColor', fontWeight: 'lg' },
              '&:focus-visible': { outline: '2px solid var(--joy-palette-focusVisible)', outlineOffset: -2 },
            },
          }}
        >
          {calendar.weekdays.map((weekday) => (
            <Typography key={weekday} level="body-xs" sx={{ py: 0.5 }}>
              {weekday}
            </Typography>
          ))}
          {calendar.days.map(({ day, date, label }) => {
            const focused = date === current
            return (
              <button
                key={date}
                ref={focused ? focusDay : undefined}
                type="button"
                tabIndex={focused ? 0 : -1}
                aria-label={label}
                aria-current={date === todayDate ? 'date' : undefined}
                aria-pressed={date === from || date === to}
                data-outside={day.month !== month}
                data-within={from && to && date > from && date < to}
                onClick={() => chooseDay(day)}
              >
                {day.day}
              </button>
            )
          })}
        </Box>
      </Box>
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        sx={{ position: 'sticky', bottom: 0, bgcolor: 'background.popup', zIndex: 1, py: 1, mb: -1 }}
      >
        <Button type="button" size="sm" variant="plain" onClick={() => chooseDay(today)} sx={{ mr: 'auto' }}>
          <T id="events.filters.today" />
        </Button>
        <Button type="button" size="sm" color="neutral" variant="plain" onClick={onClose}>
          <T id="common.cancel" />
        </Button>
        <Button type="submit" size="sm" disabled={!!invalid}>
          <T id="events.filters.apply" />
        </Button>
      </Stack>
    </Stack>
  )
}

export default function EventTimeRange({ value, appliedRange, onChange }: RangeProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const compact = useMediaQuery('(max-width: 600px)')
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    if (!anchor || !panel || compact) return
    const position = () => {
      const { right, bottom } = anchor.getBoundingClientRect()
      const { width, height } = panel.getBoundingClientRect()
      const left = Math.min(right, window.innerWidth - 16) - width
      const top = Math.min(bottom + 6, window.innerHeight - height - 16)
      panel.style.setProperty('left', `${Math.max(16, left)}px`)
      panel.style.setProperty('top', `${Math.max(16, top)}px`)
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(panel)
    window.addEventListener('resize', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      panel.style.removeProperty('left')
      panel.style.removeProperty('top')
    }
  }, [anchor, panel, compact])

  const labelId = useId()
  const valueId = useId()
  const custom = typeof value !== 'string'
  const close = () => setAnchor(null)
  return (
    <>
      <FormControl size="sm" sx={{ flex: custom ? '1 1 auto' : '1 1 10rem', minWidth: 0 }}>
        <FormLabel id={labelId}>
          <T id="timeRange.label" />
        </FormLabel>
        <Button
          type="button"
          name="time_range"
          variant="outlined"
          color="neutral"
          size="sm"
          aria-labelledby={`${labelId} ${valueId}`}
          aria-haspopup="dialog"
          aria-expanded={!!anchor}
          startDecorator={<CalendarDaysIcon />}
          endDecorator={<ChevronsUpDownIcon size={18} />}
          onClick={(event: MouseEvent<HTMLButtonElement>) => setAnchor(event.currentTarget)}
          sx={{
            textAlign: 'left',
            fontWeight: 'inherit',
            fontVariantNumeric: 'tabular-nums',
            bgcolor: 'background.surface',
            boxShadow: 'xs',
            py: 0.375,
            '@media (max-width: 375px)': {
              px: 0.75,
              fontSize: 'xs',
              '--Button-gap': '0.25rem',
              '& .MuiButton-endDecorator': { display: 'none' },
            },
            '&[aria-expanded="true"]': { borderColor: 'primary.500' },
          }}
        >
          <Box
            component="span"
            id={valueId}
            sx={{
              flex: '1 1 auto',
              '& span': { whiteSpace: 'nowrap' },
              '& time': { display: 'inline-block', maxWidth: '100%' },
            }}
          >
            {custom ? <RangeLabel {...value} /> : <T id={`timeRange.${value}`} />}
          </Box>
        </Button>
      </FormControl>
      <Modal
        open={!!anchor}
        onClose={close}
        slotProps={compact ? undefined : { backdrop: { sx: { bgcolor: 'transparent', backdropFilter: 'none' } } }}
      >
        <Sheet
          ref={setPanel}
          role="dialog"
          aria-labelledby={labelId}
          variant="outlined"
          sx={{
            position: 'fixed',
            ...(compact && { inset: 0, m: 'auto', height: 'fit-content' }),
            width: '26rem',
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: 'calc(100dvh - 32px)',
            overflow: 'auto',
            scrollPaddingBottom: '3.5rem',
            borderRadius: 'md',
            boxShadow: 'lg',
          }}
        >
          <RangePanel
            value={value}
            appliedRange={appliedRange}
            onClose={close}
            onChange={(range) => {
              onChange(range)
              close()
            }}
          />
        </Sheet>
      </Modal>
    </>
  )
}
