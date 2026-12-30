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
import { translate } from '@/i18n/messages'
import { IANAZone } from 'luxon'

import { durationNanos } from './duration'

// api/v1alpha1.StandardCronParser uses robfig/cron with optional leading seconds.
interface Unit {
  key: string
  min: number
  max: number
  aliases?: string[]
}

const units: Unit[] = [
  { key: 'second', min: 0, max: 59 },
  { key: 'minute', min: 0, max: 59 },
  { key: 'hour', min: 0, max: 23 },
  { key: 'day', min: 1, max: 31 },
  { key: 'month', min: 1, max: 12, aliases: 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ') },
  { key: 'weekday', min: 0, max: 6, aliases: 'SUN MON TUE WED THU FRI SAT'.split(' ') },
]

const descriptors = new Map([
  ['@hourly', 'hourly'],
  ['@daily', 'midnight'],
  ['@midnight', 'midnight'],
  ['@weekly', 'weekly'],
  ['@monthly', 'monthly'],
  ['@annually', 'yearly'],
  ['@yearly', 'yearly'],
])

interface CronField {
  unit: Unit
  value: string
  start: number
}

interface Schedule {
  fields?: CronField[]
  zone?: string
  descriptor?: string
  interval?: string
  error?: string
}

export function fieldRange({ min, max, aliases }: Unit) {
  const range = min + '–' + max
  return aliases ? range + ' / ' + aliases[0] + '–' + aliases.at(-1) : range
}

function fieldNumber(value: string, { min, aliases }: Unit) {
  if (/^\+?\d+$/.test(value)) return Number(value)
  const index = aliases?.indexOf(value.toUpperCase()) ?? -1
  return index < 0 ? NaN : index + min
}

const wildcard = (text: string) => text === '*' || text === '?'

function checkField({ unit, value }: CronField) {
  for (const item of value.split(',')) {
    const [range, step, extra] = item.split('/')
    if (step !== undefined) {
      const stride = /^\+?\d+$/.test(step) ? BigInt(step) : 0n
      if (extra !== undefined || stride < 1n || stride >= 1n << 63n)
        return translate('cron.invalidStep', { value: item })
    }
    if (wildcard(range)) continue
    const [from, to = from, rest] = range.split('-')
    const start = fieldNumber(from, unit)
    const end = fieldNumber(to, unit)
    if (rest !== undefined || !(unit.min <= start && start <= end && end <= unit.max)) {
      return translate('cron.invalidField', { field: translate('cron.' + unit.key), value, range: fieldRange(unit) })
    }
  }
}

// ConstantDelaySchedule truncates to whole seconds, with a minimum of one second.
function intervalDuration(raw: string) {
  if (raw !== raw.trim()) return
  const ns = durationNanos(raw)
  if (ns === undefined) return
  const second = 1_000_000_000n
  if (ns < second) return '1s'
  return ns % second === 0n ? raw : ns / second + 's'
}

export function parseSchedule(source = ''): Schedule {
  const expression = source.trim()
  if (!expression) return { error: translate('validation.schedule') }

  const prefix = expression.match(/^(?:CRON_TZ|TZ)=([^\s]+) +/)
  if (!prefix && /^(?:CRON_TZ|TZ)=/.test(expression)) return { error: translate('cron.invalidZone') }
  const zone = prefix?.[1]
  if (zone && zone !== 'Local' && (/^[+-]/.test(zone) || !IANAZone.create(zone).isValid)) {
    return { error: translate('cron.unknownZone', { zone }) }
  }
  const body = expression.slice(prefix?.[0].length ?? 0).trimStart()
  if (body.startsWith('@')) {
    if (body === '@every' || body.startsWith('@every ')) {
      const interval = intervalDuration(body.slice(7))
      return interval ? { interval } : { error: translate('cron.invalidInterval') }
    }
    const descriptor = descriptors.get(body)
    return descriptor ? { descriptor, zone } : { error: translate('cron.invalidDescriptor') }
  }

  const tokens = Array.from(body.matchAll(/\S+/g))
  if (tokens.length !== 5 && tokens.length !== 6) {
    return { error: translate('cron.fieldCount', { count: tokens.length }) }
  }
  // Index into the original string so selecting a segment never rewrites pasted YAML.
  const offset = source.trimEnd().length - body.length
  const fields = tokens.map((match, i) => ({
    unit: units[units.length - tokens.length + i],
    value: match[0],
    start: offset + match.index,
  }))
  for (const field of fields) {
    const error = checkField(field)
    if (error) return { fields, zone, error }
  }
  return { fields, zone }
}

function describeFields(fields: CronField[]) {
  const values = fields.map((field) => field.value.toUpperCase())
  const [s, m, h, day, month, week] = values.length === 6 ? values : ['0', ...values]
  const daily = [day, month, week].every(wildcard)
  const numeric = (value: string) => /^\d+$/.test(value)
  if (daily && wildcard(h)) {
    if (wildcard(m) && wildcard(s)) return translate('cron.everySecond')
    if (wildcard(m) && /^\*\/\d+$/.test(s)) {
      const step = Number(s.slice(2))
      return step >= 60 ? translate('cron.everyMinute') : translate('cron.secondsStep', { step })
    }
    if (Number(s) === 0) {
      if (wildcard(m)) return translate('cron.everyMinute')
      if (/^\*\/\d+$/.test(m)) {
        const step = Number(m.slice(2))
        return step >= 60 ? translate('cron.hourly') : translate('cron.minutesStep', { step })
      }
      if (Number(m) === 0) return translate('cron.hourly')
      if (numeric(m)) return translate('cron.atMinute', { minute: Number(m) })
    }
  }
  if ([s, m, h].every(numeric) && wildcard(month)) {
    const time = [h, m, ...(Number(s) ? [s] : [])].map((v) => String(Number(v)).padStart(2, '0')).join(':')
    if (daily) return translate('cron.dailyAt', { time })
    if (wildcard(day)) {
      if (week === 'MON-FRI' || week === '1-5') return translate('cron.weekdaysAt', { time })
      const weekday = fieldNumber(week, units[5])
      if (Number.isInteger(weekday)) return translate('cron.weeklyAt', { weekday, time })
    }
    if (wildcard(week) && numeric(day)) return translate('cron.monthlyAt', { day: Number(day), time })
  }
  return translate(fields.length === 6 ? 'cron.sixFields' : 'cron.fiveFields')
}

export function describeSchedule({ fields, descriptor, zone, interval }: Schedule) {
  if (interval) return translate('cron.every', { interval })
  const description = fields ? describeFields(fields) : translate('cron.' + descriptor)
  return description + ' · ' + (zone ?? translate('cron.defaultZone'))
}
