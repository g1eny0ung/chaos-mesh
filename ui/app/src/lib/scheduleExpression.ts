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

const nanoseconds: Record<string, bigint> = {
  h: 3_600_000_000_000n,
  m: 60_000_000_000n,
  s: 1_000_000_000n,
  ms: 1_000_000n,
  us: 1_000n,
  µs: 1_000n,
  μs: 1_000n,
  ns: 1n,
}

// Go durations are signed 64-bit nanoseconds. Each component truncates independently.
export function durationNanos(value?: string) {
  if (typeof value !== 'string') return
  const text = value.trim()
  const raw = text.replace(/^[+-]/, '')
  if (!raw) return
  if (raw === '0') return 0n

  let total = 0n
  let length = 0
  for (const [part, amount, unit] of raw.matchAll(/(\d+(?:\.\d*)?|\.\d+)(ns|us|µs|μs|ms|s|m|h)/gy)) {
    const [whole, fraction = ''] = amount.split('.')
    total += (BigInt(whole + fraction) * nanoseconds[unit]) / 10n ** BigInt(fraction.length)
    length += part.length
  }
  if (length !== raw.length) return
  const signed = text.startsWith('-') ? -total : total
  if (BigInt.asIntN(64, signed) === signed) return signed
}

export function validDuration(value?: string) {
  return durationNanos(value) !== undefined
}

export function isNonNegativeDuration(value?: string) {
  return (durationNanos(value) ?? -1n) >= 0n
}

export function isPositiveDuration(value?: string) {
  return (durationNanos(value) ?? 0n) > 0n
}

export function isPositiveDurationOrSeconds(value?: string) {
  const seconds = Number(value?.trim())
  return isPositiveDuration(value) || (Number.isFinite(seconds) && seconds > 0)
}
