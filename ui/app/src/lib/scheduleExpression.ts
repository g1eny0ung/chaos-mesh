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

// Match the syntax accepted by v1alpha1.StandardCronParser (robfig/cron).
const cronFields = [
  { min: 0, max: 59 },
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12, names: 'jan feb mar apr may jun jul aug sep oct nov dec' },
  { min: 0, max: 6, names: 'sun mon tue wed thu fri sat' },
]

function validField(field: string, { min, max, names }: (typeof cronFields)[number]) {
  const parse = (token: string) => {
    const index = names?.split(' ').indexOf(token.toLowerCase()) ?? -1
    return index >= 0 ? index + min : /^\+?\d+$/.test(token) ? Number(token) : NaN
  }
  return field.split(',').every((part) => {
    const [range, step, ...extra] = part.split('/')
    if (extra.length || (step !== undefined && (!/^\+?\d+$/.test(step) || Number(step) <= 0))) return false
    if (range === '*' || range === '?') return true
    const [start, end = start, ...rest] = range.split('-')
    const from = parse(start)
    const to = parse(end)
    return !rest.length && min <= from && from <= to && to <= max
  })
}

export function validDuration(value: string) {
  return /^[+-]?(?:0|(?:(?:\d+(?:\.\d*)?|\.\d+)(?:ns|us|µs|μs|ms|s|m|h))+)$/.test(value)
}

export function validScheduleExpression(value: string) {
  let cron = value
  if (/^(?:CRON_)?TZ=/.test(cron)) {
    const zone = /^(?:CRON_)?TZ=([^ ]*) (.+)$/s.exec(cron)
    if (!zone) return false
    try {
      if (zone[1] && zone[1] !== 'Local') new Intl.DateTimeFormat('en', { timeZone: zone[1] })
    } catch {
      return false
    }
    cron = zone[2].trim()
  }
  if (cron.startsWith('@every ')) return validDuration(cron.slice(7))
  if (cron.startsWith('@')) return /^@(yearly|annually|monthly|weekly|daily|midnight|hourly)$/.test(cron)
  const fields = cron.trim().split(/\s+/)
  if (fields.length === 5) fields.unshift('0')
  return fields.length === 6 && fields.every((field, index) => validField(field, cronFields[index]))
}
