/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { data } from '@/chaosForms/PhysicalMachineChaos'
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { isNonNegativeDuration, isPositiveDuration } from '@/lib/duration'

import { generatedSchema, issue } from './constraints'
import { type AtomFormData, formToRecords } from './formData'

function isPositiveDurationOrSeconds(value?: string) {
  const seconds = Number(value?.trim())
  return isPositiveDuration(value) || (Number.isFinite(seconds) && seconds > 0)
}

export function hostActionFields(action: string): AtomFormData[] {
  const fields = (data.find(({ label }) => label === action)?.children ?? []) as AtomFormData[]
  // The physical machine webhook trims string choices. Keep the raw YAML value until it is edited.
  return fields.map((field) => {
    if (field.field === 'select') return { ...field, trim: true }
    // Whitespace is valid file content, including a single space or newline.
    if (
      (action === 'file-append' && field.label === 'data') ||
      (action === 'file-replace' && (field.label === 'origin-string' || field.label === 'dest-string'))
    )
      return { ...field, allowWhitespace: true }
    return field
  })
}

export function hostActionInitialValues(action: string, saved?: FieldValues) {
  return { action, [action]: saved?.[action] ?? formToRecords(hostActionFields(action)) }
}

export function hostActionSchema(action: string) {
  const params = generatedSchema(hostActionFields(action)).superRefine((v: FieldValues, ctx) => {
    const error = (field: string, key: string) => issue(ctx, field, `validation.${key}`)
    switch (action) {
      case 'kafka-io':
        if (!v.nonReadable && !v.nonWritable) error('nonReadable', 'kafkaIO')
        break
      case 'stress-mem':
        if (v.time && !isNonNegativeDuration(v.time)) error('time', 'nonNegativeDuration')
        break
      case 'stress-cpu':
        if (v.workers === 0) error('workers', 'nonZero')
        break
      case 'network-loss':
      case 'network-corrupt':
      case 'network-duplicate':
        if (!(Number(v.percent) > 0 && Number(v.percent) <= 100)) error('percent', 'networkPercent')
        if (v.correlation && !(v.correlation.trim() && Number(v.correlation) >= 0 && Number(v.correlation) <= 100))
          error('correlation', 'networkCorrelation')
        break
      case 'network-down':
      case 'network-flood':
        if (v.duration && !isPositiveDurationOrSeconds(v.duration)) error('duration', 'networkDuration')
        break
      case 'network-bandwidth':
        if ((v.peakrate == null) !== (v.minburst == null))
          error(v.peakrate == null ? 'peakrate' : 'minburst', 'bandwidthPair')
        break
      case 'http-abort':
      case 'http-delay':
        if (v.proxy_ports.some((port: number) => port < 1 || port > 65535)) error('proxy_ports', 'port')
        if (v.code && !/^[1-5]\d{2}$/.test(v.code.trim())) error('code', 'httpCode')
        if (v.delay && !isNonNegativeDuration(v.delay)) error('delay', 'nonNegativeDuration')
        break
      case 'redis-expiration':
        if (v.expiration && !isNonNegativeDuration(v.expiration)) error('expiration', 'nonNegativeDuration')
        break
      case 'redis-cacheLimit':
        if (v.percent && (!/^(?:\d+(?:\.\d*)?|\.\d+)%$/.test(v.percent.trim()) || parseFloat(v.percent) <= 0))
          error('percent', 'cachePercent')
        if (Boolean(v.cacheSize?.trim()) === Boolean(v.percent)) error('cacheSize', 'cacheLimit')
        break
      case 'jvm-mysql':
        if (!v.exception?.trim() && !v.latency) error('latency', 'mysqlFault')
        break
      case 'jvm-stress':
        if (Boolean(v['cpu-count']) === Boolean(v['mem-type'])) error('cpu-count', 'jvmStress')
        break
    }
  })
  return z.object({ [action]: params })
}
