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
 *
 */
import { translate } from '@/i18n/messages'
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { scopeSchema } from '@/components/Scope/schema'

import { validDuration } from '@/lib/duration'
import type { SelectorForm } from '@/lib/selectorSpec'

import { generatedSchema, issue } from './constraints'
import type { kubernetesActionForm } from './kubernetesActionForm'
import { netemSchema, validateNetworkEffects } from './netem'

const isIPAddress = (address: string) => {
  if (address.includes(':')) {
    if (!/^[0-9a-fA-F:.]+$/.test(address)) return false
    try {
      return new URL(`http://[${address}]`).hostname.startsWith('[')
    } catch {
      return false
    }
  }

  const octets = address.split('.')
  return octets.length === 4 && octets.every((octet) => /^(0|[1-9][0-9]{0,2})$/.test(octet) && Number(octet) <= 255)
}

function mappingError(entries: string[]) {
  const domains = new Set<string>()
  for (const entry of entries) {
    const parts = entry.split('=')
    if (parts.length !== 2) return translate('validation.mappingFormat')
    const [name, address] = parts
    const domain = name.toLowerCase().replace(/\.$/, '')
    if (domain.length > 253 || !domain.split('.').every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))
      return translate('validation.domain', { name })
    if (!isIPAddress(address)) return translate('validation.ip', { address })
    if (domains.has(domain)) return translate('validation.duplicate', { name })
    domains.add(domain)
  }
}

function checkStress({ stressors, stressngStressors }: FieldValues, ctx: z.RefinementCtx) {
  const { cpu, memory } = stressors ?? {}
  for (const key of ['cpu', 'memory']) {
    if (stressors?.[key]?.workers < 0) issue(ctx, `stressors.${key}.workers`, 'validation.workerRange')
  }
  if (stressngStressors?.trim()) return
  if (memory?.workers > 0) {
    if (!memory.size?.trim() && !/(?:^|\s)--?size(?:=|\s+)\S/.test(memory.options?.join(' ') ?? '')) {
      issue(ctx, 'stressors.memory.size', 'validation.containerMemorySize')
    }
  } else if (!cpu?.workers) {
    issue(ctx, 'stressors.cpu.workers', 'validation.workers')
    issue(ctx, 'stressors.memory.workers', 'validation.workers')
  }
}

const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
const requestMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS', 'TRACE', 'CONNECT']

function checkHTTP({ port, target, method, delay, replace, patch }: FieldValues, ctx: z.RefinementCtx) {
  if (port > 65535) issue(ctx, 'port', 'validation.port')
  if (target === 'Request' && method !== undefined && !requestMethods.includes(method))
    issue(ctx, 'method', 'yamlImport.oneOf', { choices: requestMethods.join(', ') })
  if (delay !== undefined && (delay !== delay.trim() || !validDuration(delay)))
    issue(ctx, 'delay', 'yamlImport.duration')
  if (replace?.bodyEncoding === 'base64' && replace.body && !base64Pattern.test(replace.body))
    issue(ctx, 'replace.body', 'yamlImport.base64')
  if (patch?.body?.value) {
    try {
      JSON.parse(patch.body.value)
    } catch {
      issue(ctx, 'patch.body.value', 'validation.json')
    }
  }
  for (const key of ['headers', 'queries']) {
    if (patch?.[key]?.some((entry: string) => !entry.split(':', 1)[0].trim()))
      issue(ctx, `patch.${key}`, 'yamlImport.format')
  }
}

export function kubernetesParameterSchema(form: ReturnType<typeof kubernetesActionForm>) {
  const { kind, action, inline, additional, netem } = form
  const parameters = generatedSchema([...inline, ...additional])
  const fields = form.hasTarget ? parameters.extend({ target: z.unknown().optional() }) : parameters
  const schema = fields.superRefine((v: FieldValues, ctx) => {
    switch (kind) {
      case 'DNSChaos':
        if (action === 'static') {
          const error = mappingError(v.domainIpMapping)
          if (error) ctx.addIssue({ code: 'custom', path: ['domainIpMapping'], message: error })
        }
        break
      case 'StressChaos':
        checkStress(v, ctx)
        break
      case 'HTTPChaos':
        checkHTTP(v, ctx)
        break
      case 'JVMChaos':
        if (action === 'latency' && v.latency === 0) issue(ctx, 'latency', 'validation.nonZero')
        if (action === 'mysql' && !v.exception?.trim() && !v.latency) issue(ctx, 'latency', 'validation.mysqlFault')
        if (action === 'stress' && (v.cpuCount < 0 || Boolean(v.cpuCount) === Boolean(v.memType)))
          issue(ctx, 'cpuCount', 'validation.jvmStress')
        break
      case 'NetworkChaos':
        if (
          action !== 'partition' &&
          (v.direction === 'from' || v.direction === 'both') &&
          (!v.target || v.externalTargets?.length)
        ) {
          issue(ctx, 'direction', 'validation.netemTarget')
        }
        if (action !== 'netem') validateNetworkEffects(v, ctx)
        break
    }
  })
  return netem.length ? schema.and(netemSchema(netem)) : schema
}

export function kubernetesActionSchema(form: ReturnType<typeof kubernetesActionForm>, workflowTarget?: SelectorForm) {
  const schema = kubernetesParameterSchema(form)
  return form.hasTarget ? schema.and(z.object({ target: scopeSchema('k8s', workflowTarget).optional() })) : schema
}
