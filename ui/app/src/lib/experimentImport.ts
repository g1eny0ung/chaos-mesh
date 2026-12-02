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
import experiments from '@/formik/experiments'
import { prepareDataForValidation } from 'formik'
import { YAMLException } from 'js-yaml'
import { isEqual, isPlainObject, omit } from 'lodash'
import { type AnyObjectSchema, ValidationError } from 'yup'

import { hostActionInitialValues, hostActionSchema } from '@/components/AutoForm/hostActionForm'
import { kubernetesActionForm } from '@/components/AutoForm/kubernetesActionForm'
import { kubernetesActionSchema, validateKubernetesAction } from '@/components/AutoForm/kubernetesValidation'
import { data as scheduleDefaults } from '@/components/Schedule/types'

import { experimentDefinition } from './experimentCatalog'
import { parseSubmit, parseYAML } from './formikhelpers'
import { validDuration, validScheduleExpression } from './scheduleExpression'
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
  exclusiveMinimum?: boolean
  pattern?: string
  format?: string
  default?: unknown
  nullable?: boolean
}

declare const __CHAOS_SCHEDULE_SPEC__: Schema
const templates = Object.values(experiments).map(({ scheduleField }) => scheduleField)
const serverMetadata = [
  'uid',
  'resourceVersion',
  'generation',
  'creationTimestamp',
  'deletionTimestamp',
  'deletionGracePeriodSeconds',
  'managedFields',
  'selfLink',
]
const metadataFields = ['name', 'namespace', 'labels', 'annotations']

function invalid(path: string, message: string): never {
  throw new Error(`${path}: ${message}`)
}

function unsupported(path: string): never {
  throw new Error(`${path}: the creation form cannot represent this field or value.`)
}

function object(value: unknown, path: string): Fields {
  if (!isPlainObject(value)) invalid(path, 'expected an object.')
  return value as Fields
}

function validateSchema(value: unknown, schema: Schema, path: string) {
  if (value === null && schema.nullable) return
  if (schema.type === 'object') {
    const fields = object(value, path)
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(fields, key)) invalid(`${path}.${key}`, 'required field is missing.')
    }
    for (const [key, child] of Object.entries(fields)) {
      const childPath = `${path}.${key}`
      const rule =
        schema.properties && Object.hasOwn(schema.properties, key)
          ? schema.properties[key]
          : schema.additionalProperties
      if (!rule) invalid(childPath, 'unknown field.')
      validateSchema(child, rule, childPath)
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) invalid(path, 'expected a list.')
    value.forEach((item, index) => validateSchema(item, schema.items!, `${path}[${index}]`))
  } else if (schema.type === 'integer') {
    if (typeof value !== 'number' || !Number.isSafeInteger(value))
      invalid(path, 'expected a whole number within the supported range.')
    if (schema.format === 'int32' && (value < -2147483648 || value > 2147483647))
      invalid(path, 'expected a 32-bit integer.')
    if (schema.minimum !== undefined && (schema.exclusiveMinimum ? value <= schema.minimum : value < schema.minimum)) {
      invalid(path, `expected a number ${schema.exclusiveMinimum ? 'greater than' : 'at least'} ${schema.minimum}.`)
    }
    if (schema.maximum !== undefined && value > schema.maximum)
      invalid(path, `expected a number at most ${schema.maximum}.`)
  } else if (typeof value !== schema.type) {
    invalid(path, `expected ${schema.type}.`)
  }
  if (schema.enum && !schema.enum.includes(value as string)) invalid(path, `expected one of ${schema.enum.join(', ')}.`)
  if (schema.pattern && !new RegExp(schema.pattern).test(value as string)) invalid(path, 'invalid format.')
  if (
    schema.format === 'byte' &&
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value as string)
  )
    invalid(path, 'expected a base64 string.')
}

function readMetadata(value: unknown) {
  const metadata: Fields = omit(object(value, 'metadata'), serverMetadata)
  for (const key of Object.keys(metadata)) {
    if (!metadataFields.includes(key)) unsupported(`metadata.${key}`)
  }
  const dnsLabel = '[a-z0-9](?:[-a-z0-9]*[a-z0-9])?'
  if (
    typeof metadata.name !== 'string' ||
    metadata.name.length > 253 ||
    !new RegExp(`^${dnsLabel}(?:\\.${dnsLabel})*$`).test(metadata.name)
  ) {
    invalid('metadata.name', 'expected a lowercase DNS subdomain name.')
  }
  if (
    metadata.namespace !== undefined &&
    (typeof metadata.namespace !== 'string' ||
      metadata.namespace.length > 63 ||
      !new RegExp(`^${dnsLabel}$`).test(metadata.namespace))
  ) {
    invalid('metadata.namespace', 'expected a lowercase DNS label.')
  }
  for (const key of ['labels', 'annotations']) {
    if (metadata[key] !== undefined)
      validateSchema(metadata[key], { type: 'object', additionalProperties: { type: 'string' } }, `metadata.${key}`)
  }
  return { ...metadata, namespace: metadata.namespace ?? 'default' }
}

function validateScope(spec: Fields, host: boolean, namespace: string, path: string) {
  const { selector, mode, value } = spec
  if (
    ['fixed', 'fixed-percent', 'random-max-percent'].includes(mode) &&
    (!/^\+?\d+$/.test(value ?? '') || Number(value) <= 0 || (mode !== 'fixed' && Number(value) > 100))
  ) {
    invalid(
      `${path}.value`,
      mode === 'fixed' ? 'expected a positive count.' : 'expected a whole percentage from 1 to 100.',
    )
  }
  if (host && spec.address?.length) {
    if (Object.values(selector ?? {}).some((field) => Object.keys(field as object).length))
      invalid(`${path}.selector`, 'choose either address or selector.')
    if (spec.address.some((address: string) => !address.trim()))
      invalid(`${path}.address`, 'host addresses must not be blank.')
    return
  }
  if (!selector) invalid(`${path}.selector`, 'a target selector is required.')
  if (!host && !selector.namespaces?.length && !Object.keys(selector.pods ?? {}).length)
    selector.namespaces = [namespace]
  for (const [i, expr] of (selector.expressionSelectors ?? []).entries()) {
    const at = `${path}.selector.expressionSelectors[${i}]`
    if (!expr.key.trim()) invalid(`${at}.key`, 'expected a non-empty label key.')
    if (!['In', 'NotIn', 'Exists', 'DoesNotExist'].includes(expr.operator))
      invalid(`${at}.operator`, 'invalid selector operator.')
    if (takesExpressionValues(expr.operator) !== Boolean(expr.values?.length))
      invalid(`${at}.values`, 'values must match the selector operator.')
  }
  const env = host ? 'physic' : 'k8s'
  const issue = selectorIssue(env, decodeSelector(env, selector))
  if (issue) invalid(`${path}.selector.${issue.key}`, 'invalid selection.')
}

function validateForm(schema: AnyObjectSchema | undefined, values: Fields, path: string) {
  try {
    schema?.validateSync(prepareDataForValidation(values))
  } catch (error) {
    if (error instanceof ValidationError) invalid(error.path ? `${path}.${error.path}` : path, error.message)
    throw error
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

export function parseExperimentImport(source: string, options: Options) {
  let doc: Fields
  try {
    doc = object(loadYaml(source), 'document')
  } catch (error) {
    if (error instanceof YAMLException) {
      const at = error.mark ? `line ${error.mark.line + 1}, column ${error.mark.column + 1}` : 'document'
      invalid(at, error.reason)
    }
    throw error
  }
  for (const key of Object.keys(doc)) {
    if (!['apiVersion', 'kind', 'metadata', 'spec', 'status'].includes(key)) invalid(key, 'unknown field.')
  }
  if (doc.apiVersion !== 'chaos-mesh.org/v1alpha1') invalid('apiVersion', 'expected chaos-mesh.org/v1alpha1.')
  const scheduled = doc.kind === 'Schedule'
  if (scheduled !== Boolean(options.inSchedule))
    invalid('kind', scheduled ? 'import Schedule on the schedule page.' : 'this page expects Schedule.')
  const outer = object(doc.spec, 'spec')
  const kind = scheduled ? outer.type : doc.kind
  const definition = typeof kind === 'string' ? experimentDefinition(kind) : undefined
  if (!definition?.scheduleField) invalid(scheduled ? 'spec.type' : 'kind', 'unsupported experiment kind.')
  if (kind === 'DNSChaos' && !options.dnsEnabled) invalid(scheduled ? 'spec.type' : 'kind', 'DNSChaos is disabled.')
  const field = definition.scheduleField
  const path = scheduled ? `spec.${field}` : 'spec'
  if (scheduled) {
    if (!Object.hasOwn(outer, field)) invalid(path, `required for ${kind}.`)
    const other = templates.find((key) => key !== field && Object.hasOwn(outer, key))
    if (other) invalid(`spec.${other}`, `only ${field} matches spec.type.`)
    validateSchema(outer, __CHAOS_SCHEDULE_SPEC__, 'spec')
    if (!validScheduleExpression(outer.schedule)) invalid('spec.schedule', 'invalid cron expression.')
  } else validateSchema(outer, __CHAOS_SCHEDULE_SPEC__.properties![field], path)
  const spec = scheduled ? outer[field] : outer
  const metadata = readMetadata(doc.metadata)
  const host = kind === 'PhysicalMachineChaos'
  if (definition.hasAction && !definition.actions.includes(spec.action))
    invalid(`${path}.action`, 'unsupported action.')
  if (host && !spec[spec.action]) invalid(`${path}.${spec.action}`, 'action parameters are required.')
  if (definition.hasSelector) validateScope(spec, host, metadata.namespace, path)
  if (kind === 'NetworkChaos' && spec.target) validateScope(spec.target, false, metadata.namespace, `${path}.target`)
  if (spec.duration && !validDuration(spec.duration)) invalid(`${path}.duration`, 'invalid duration.')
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
  const initial = form?.initial ?? hostActionInitialValues(spec.action, parameters)
  const schema = host ? hostActionSchema(spec.action) : kubernetesActionSchema(kind, spec.action)
  validateForm(schema, initial, path)
  if (Object.keys(validateKubernetesAction(kind, initial)).length)
    invalid(`${path}.stressors`, 'supply a positive worker count or stress-ng options.')
  const output = parseSubmit(
    parsed.env,
    kind,
    {
      metadata: basic.metadata,
      spec: { ...(scheduled && scheduleDefaults), ...basic.spec, ...initial },
    },
    options,
  )
  checkPreserved(resource, output, 'document')
  return parsed
}
