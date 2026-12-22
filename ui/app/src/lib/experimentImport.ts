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
import experiments from '@/chaosForms/experiments'
import { translate } from '@/i18n/messages'
import type { V1alpha1Template } from '@/openapi/index.schemas'
import { YAMLException } from 'js-yaml'
import { isEqual, isPlainObject } from 'lodash'
import type { z } from 'zod'

import { hostActionSchema } from '@/components/AutoForm/hostActionForm'
import { kubernetesActionForm } from '@/components/AutoForm/kubernetesActionForm'
import { kubernetesParameterSchema } from '@/components/AutoForm/kubernetesValidation'
import { checkNetemInput } from '@/components/AutoForm/netem'
import { statusCheckSchema } from '@/components/AutoForm/validation'

import { parseSchedule } from './cron'
import { experimentDefinition, workflowExperiment } from './experimentCatalog'
import { parseSubmit, parseYAML } from './experimentForm'
import { base64Pattern, decodeKubernetesSpec, normalizeStressngArguments } from './kubernetesSpec'
import { checkPhysicalMachineInput, decodePhysicalMachineSpec } from './physicalMachineSpec'
import { readResourceMetadata } from './resourceMetadata'
import { isPositiveDuration, validDuration } from './scheduleExpression'
import { decodeSelector, selectorIssue, takesExpressionValues } from './selectorSpec'
import { loadYaml } from './yaml'

type Fields = Record<string, any>
type Options = { inSchedule?: boolean; useNewPhysicalMachine: boolean; dnsEnabled: boolean }

interface Schema {
  type: string
  required?: string[]
  properties?: Record<string, Schema>
  items?: Schema
  additionalProperties?: Schema
  enum?: string[]
  minimum?: number
  maximum?: number
  minLength?: number
  maxLength?: number
  exclusiveMinimum?: boolean
  pattern?: string
  format?: string
  default?: unknown
  nullable?: boolean
}

declare const __CHAOS_SCHEDULE_SPEC__: Schema
declare const __CHAOS_STATUS_CHECK_SPEC__: Schema
const templates = Object.values(experiments).map(({ scheduleField }) => scheduleField)

function invalid(path: string, message: string): never {
  throw new Error(`${path}: ${message}`)
}

function unsupported(path: string): never {
  invalid(path, translate('yamlImport.unsupported'))
}

function object(value: unknown, path: string): Fields {
  if (!isPlainObject(value)) invalid(path, translate('yamlImport.object'))
  return value as Fields
}

function validateSchema(value: unknown, schema: Schema, path: string) {
  if (value === null && schema.nullable) return
  if (schema.type === 'object') {
    const fields = object(value, path)
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(fields, key)) invalid(`${path}.${key}`, translate('yamlImport.missing'))
    }
    for (const [key, child] of Object.entries(fields)) {
      const childPath = `${path}.${key}`
      const rule =
        schema.properties && Object.hasOwn(schema.properties, key)
          ? schema.properties[key]
          : schema.additionalProperties
      if (!rule) invalid(childPath, translate('yamlImport.unknown'))
      validateSchema(child, rule, childPath)
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) invalid(path, translate('yamlImport.list'))
    value.forEach((item, index) => validateSchema(item, schema.items!, `${path}[${index}]`))
  } else if (schema.type === 'integer') {
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) invalid(path, translate('yamlImport.integer'))
    if (schema.format === 'int32' && (value < -2147483648 || value > 2147483647))
      invalid(path, translate('yamlImport.int32'))
    if (schema.minimum !== undefined && (schema.exclusiveMinimum ? value <= schema.minimum : value < schema.minimum)) {
      invalid(
        path,
        translate(schema.exclusiveMinimum ? 'yamlImport.greater' : 'yamlImport.minimum', { limit: schema.minimum }),
      )
    }
    if (schema.maximum !== undefined && value > schema.maximum)
      invalid(path, translate('yamlImport.maximum', { limit: schema.maximum }))
  } else if (typeof value !== schema.type) {
    invalid(path, translate('yamlImport.type', { type: schema.type }))
  }
  if (schema.enum && !schema.enum.includes(value as string))
    invalid(path, translate('yamlImport.oneOf', { choices: schema.enum.join(', ') }))
  if (
    typeof value === 'string' &&
    ((schema.minLength !== undefined && value.length < schema.minLength) ||
      (schema.maxLength !== undefined && value.length > schema.maxLength))
  )
    invalid(path, translate('yamlImport.format'))
  if (schema.pattern && !new RegExp(schema.pattern).test(value as string)) invalid(path, translate('yamlImport.format'))
  if (schema.format === 'byte' && !base64Pattern.test(value as string)) invalid(path, translate('yamlImport.base64'))
}

function readMetadata(value: unknown) {
  const metadata = readResourceMetadata(value)
  if (!metadata.name) invalid('metadata.name', translate('yamlImport.name'))
  return { ...metadata, name: metadata.name, namespace: metadata.namespace ?? 'default' }
}

function validateScope(spec: Fields, host: boolean, path: string, namespace?: string) {
  const { selector, mode, value } = spec
  if (
    ['fixed', 'fixed-percent', 'random-max-percent'].includes(mode) &&
    (!/^\+?\d+$/.test(value?.trim() ?? '') || Number(value) <= 0 || (mode !== 'fixed' && Number(value) > 100))
  ) {
    invalid(`${path}.value`, mode === 'fixed' ? translate('validation.positive') : translate('validation.percentRange'))
  }
  if (host && spec.address?.length) {
    if (Object.values(selector ?? {}).some((field) => Object.keys(field as object).length))
      invalid(`${path}.selector`, translate('yamlImport.exclusive'))
    if (spec.address.some((address: string) => !address.trim()))
      invalid(`${path}.address`, translate('yamlImport.blank'))
    return
  }
  if (!selector) invalid(`${path}.selector`, translate('yamlImport.selector'))
  if (namespace && !host && !selector.namespaces?.length && !Object.keys(selector.pods ?? {}).length)
    selector.namespaces = [namespace]
  for (const [i, expr] of (selector.expressionSelectors ?? []).entries()) {
    const at = `${path}.selector.expressionSelectors[${i}]`
    if (!expr.key.trim()) invalid(`${at}.key`, translate('yamlImport.label'))
    if (!['In', 'NotIn', 'Exists', 'DoesNotExist'].includes(expr.operator))
      invalid(`${at}.operator`, translate('yamlImport.operator'))
    if (takesExpressionValues(expr.operator) !== Boolean(expr.values?.length))
      invalid(`${at}.values`, translate('yamlImport.values'))
  }
  const env = host ? 'physic' : 'k8s'
  const issue = selectorIssue(env, decodeSelector(env, selector))
  // A workflow selector can inherit the namespace at submission.
  if (issue && (namespace || issue.message !== 'namespaceError'))
    invalid(`${path}.selector.${issue.key}`, translate('yamlImport.selection'))
}

function validateForm(schema: z.ZodType, values: Fields, path: string) {
  const result = schema.safeParse(values)
  if (!result.success) {
    const { path: fields, message } = result.error.issues[0]
    invalid([path, ...fields].join('.'), message)
  }
}

function checkPreserved(source: unknown, output: unknown, path: string) {
  if (output === undefined && (Array.isArray(source) || isPlainObject(source)) && !Object.keys(source as object).length)
    return
  if (Array.isArray(source)) {
    if (!Array.isArray(output) || output.length !== source.length) unsupported(path)
    source.forEach((item, i) => checkPreserved(item, output[i], `${path}[${i}]`))
  } else if (isPlainObject(source)) {
    if (!isPlainObject(output)) unsupported(path)
    for (const [key, value] of Object.entries(source as Fields)) {
      checkPreserved(value, (output as Fields)[key], `${path}.${key}`)
    }
  } else if (source !== output) unsupported(path)
}

function validateAction(kind: string, initial: Fields, path: string, form?: ReturnType<typeof kubernetesActionForm>) {
  const schema =
    kind === 'PhysicalMachineChaos'
      ? hostActionSchema(initial.action)
      : kubernetesParameterSchema(form ?? kubernetesActionForm(kind, initial.action, initial))
  validateForm(schema, initial, path)
}

export function validateWorkflowStatusCheck(check: Fields, path: string) {
  validateSchema({ type: 'HTTP', ...check }, __CHAOS_STATUS_CHECK_SPEC__, path)
  validateForm(statusCheckSchema, check, path)
}

function validateExperiment(kind: string, spec: Fields, path: string, namespace?: string) {
  const definition = experimentDefinition(kind)!
  const host = kind === 'PhysicalMachineChaos'
  if (host) {
    if (!spec[spec.action]) invalid(`${path}.${spec.action}`, translate('yamlImport.parameters'))
    const other = definition.actions.find((action) => action !== spec.action && Object.keys(spec[action] ?? {}).length)
    if (other) unsupported(`${path}.${other}`)
  }
  if (kind === 'HTTPChaos' && spec.patch) {
    for (const key of ['headers', 'queries']) {
      const index = spec.patch[key]?.findIndex((pair: string[]) => pair.length !== 2 || !pair[0].trim())
      if (index >= 0) invalid(`${path}.patch.${key}[${index}]`, translate('yamlImport.format'))
    }
  }
  if (kind === 'NetworkChaos') checkNetemInput(spec, path)
  if (definition.hasSelector) validateScope(spec, host, path, namespace)
  if (kind === 'NetworkChaos' && spec.target) validateScope(spec.target, false, `${path}.target`, namespace)
  const validRunDuration = host ? isPositiveDuration : validDuration
  if (spec.duration && !validRunDuration(spec.duration))
    invalid(`${path}.duration`, translate(host ? 'validation.positiveDuration' : 'yamlImport.duration'))
}

function validateSchedule(schedule: Fields, field: string, path: string) {
  if (!Object.hasOwn(schedule, field))
    invalid(`${path}.${field}`, translate('yamlImport.requiredFor', { kind: schedule.type }))
  const other = templates.find((key) => key !== field && Object.hasOwn(schedule, key))
  if (other) invalid(`${path}.${other}`, translate('yamlImport.match', { field }))
  validateSchema(schedule, __CHAOS_SCHEDULE_SPEC__, path)
  // The nullable deadline and an omitted deadline both decode to nil.
  if (schedule.startingDeadlineSeconds === null) delete schedule.startingDeadlineSeconds
  const error = parseSchedule(schedule.schedule).error
  if (error) invalid(`${path}.schedule`, error)
  schedule.schedule = schedule.schedule.trim()
}

export function validateWorkflowExperiment(template: V1alpha1Template, path: string) {
  const { kind, field, spec } = workflowExperiment(template)
  const scheduled = template.templateType === 'Schedule'
  if (!field) {
    if (scheduled) invalid(`${path}.schedule.type`, translate('yamlImport.workflow', { type: kind }))
    invalid(`${path}.templateType`, translate('yamlImport.unsupportedTemplate', { type: kind }))
  }
  const specPath = scheduled ? `${path}.schedule.${field}` : `${path}.${field}`
  if (scheduled) validateSchedule(template.schedule!, field, `${path}.schedule`)
  else {
    validateSchema(spec, __CHAOS_SCHEDULE_SPEC__.properties![field], specPath)
    if (spec.duration != null) invalid(`${specPath}.duration`, translate('yamlImport.workflowDuration'))
  }
  if (kind === 'PhysicalMachineChaos') checkPhysicalMachineInput(spec, true, specPath)
  validateExperiment(kind, spec, specPath)
  let values: Fields
  if (kind === 'PhysicalMachineChaos') {
    validateAction(kind, spec, specPath)
    const params = decodePhysicalMachineSpec(spec)
    values = { ...params.scope, ...params.spec }
  } else {
    values = decodeKubernetesSpec(kind, spec)
    validateAction(kind, values, specPath)
    if (kind === 'JVMChaos') values.ruleName = spec?.name
  }
  return { field: scheduled ? 'schedule' : field, kind, values }
}

export function parseExperimentImport(source: string, options: Options) {
  let doc: Fields
  try {
    doc = object(loadYaml(source), translate('yamlImport.document'))
  } catch (error) {
    if (error instanceof YAMLException) {
      const at = error.mark
        ? translate('yamlImport.location', { line: error.mark.line + 1, column: error.mark.column + 1 })
        : translate('yamlImport.document')
      invalid(at, error.reason)
    }
    throw error
  }
  for (const key of Object.keys(doc)) {
    if (!['apiVersion', 'kind', 'metadata', 'spec', 'status'].includes(key))
      invalid(key, translate('yamlImport.unknown'))
  }
  if (doc.apiVersion !== 'chaos-mesh.org/v1alpha1') invalid('apiVersion', translate('yamlImport.version'))
  const scheduled = doc.kind === 'Schedule'
  if (scheduled !== Boolean(options.inSchedule))
    invalid('kind', scheduled ? translate('yamlImport.schedulePage') : translate('yamlImport.scheduleOnly'))
  const outer = object(doc.spec, 'spec')
  const kind = scheduled ? outer.type : doc.kind
  const definition = typeof kind === 'string' ? experimentDefinition(kind) : undefined
  if (!definition?.scheduleField) invalid(scheduled ? 'spec.type' : 'kind', translate('yamlImport.kind'))
  if (kind === 'DNSChaos' && !options.dnsEnabled) invalid(scheduled ? 'spec.type' : 'kind', translate('yamlImport.dns'))
  const field = definition.scheduleField
  const path = scheduled ? `spec.${field}` : 'spec'
  if (scheduled) validateSchedule(outer, field, 'spec')
  else validateSchema(outer, __CHAOS_SCHEDULE_SPEC__.properties![field], path)
  const spec = scheduled ? outer[field] : outer
  if (kind === 'StressChaos') normalizeStressngArguments(spec)
  const metadata = readMetadata(doc.metadata)
  const host = kind === 'PhysicalMachineChaos'
  validateExperiment(kind, spec, path, metadata.namespace)
  const resource = { apiVersion: doc.apiVersion, kind: doc.kind, metadata, spec: outer }
  const parsed = parseYAML(resource)
  const { basic, spec: parameters } = parsed.data
  const form = host ? undefined : kubernetesActionForm(kind, spec.action, parameters)
  if (form) {
    const editable = new Set([...form.fields, ...form.additional].map(({ label }) => label))
    if (form.hasTarget) editable.add('target')
    editable.add('action')
    editable.add('duration')
    if (definition.hasSelector) for (const key of ['selector', 'mode', 'value']) editable.add(key)
    const rules = __CHAOS_SCHEDULE_SPEC__.properties![field].properties!
    for (const [key, value] of Object.entries(spec)) {
      if (!editable.has(key) && !isEqual(value, rules[key].default)) unsupported(`${path}.${key}`)
    }
  }
  const initial = form?.initial ?? parameters
  validateAction(kind, initial, path, form)
  const output = parseSubmit(
    parsed.env,
    kind,
    {
      metadata: basic.metadata,
      spec: { ...basic.spec, ...initial },
    },
    options,
  )
  checkPreserved(resource, output, translate('yamlImport.document'))
  return parsed
}
