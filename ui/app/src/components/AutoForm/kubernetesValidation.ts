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
import type { FieldValues } from 'react-hook-form'
import { z } from 'zod'

import { mappingError } from '@/components/NewExperimentNext/data/dns'
import { scopeSchema } from '@/components/Scope/schema'

import { base64Pattern } from '@/lib/kubernetesSpec'
import { validDuration } from '@/lib/scheduleExpression'
import type { SelectorForm } from '@/lib/selectorSpec'

import { generatedSchema, issue } from './constraints'
import type { kubernetesActionForm } from './kubernetesActionForm'
import { netemSchema, validateNetworkEffects } from './netem'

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
