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
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

import { fieldData, typeTextToFieldType, typeTextToInitialValue } from './factory.js'
import { experimentSpecs, genForms, specSchema } from './index.js'

describe('openapi => factory', () => {
  test('typeTextToFieldType', () => {
    expect(typeTextToFieldType('string')).toBe('text')
    expect(typeTextToFieldType('string[]')).toBe('label')
    expect(typeTextToFieldType('number[]')).toBe('numbers')
    expect(typeTextToFieldType('{ [key: string]: string }')).toBe('label')
    expect(typeTextToFieldType('string[][]')).toBe('label')
    expect(typeTextToFieldType('{ [key: string]: string[] }')).toBe('label')
    expect(typeTextToFieldType('number')).toBe('number')
    expect(typeTextToFieldType('boolean')).toBe('select')
    expect(() => typeTextToFieldType('unknown')).toThrow()
  })

  test('typeTextToInitialValue', () => {
    expect(typeTextToInitialValue('string')).toBe('')
    expect(typeTextToInitialValue('string[]')).toEqual([])
    expect(typeTextToInitialValue('number[]')).toEqual([])
    expect(typeTextToInitialValue('string[][]')).toEqual([])
    expect(typeTextToInitialValue('{ [key: string]: string }')).toEqual([])
    expect(typeTextToInitialValue('{ [key: string]: string[] }')).toEqual([])
    expect(typeTextToInitialValue('number')).toBe('')
    expect(typeTextToInitialValue('boolean')).toBe('')
    expect(() => typeTextToInitialValue('other')).toThrow()
  })
})

describe('generated form fields', () => {
  const source = '../../app/src/openapi/index.schemas.ts'
  const program = ts.createProgram([source], { types: [] })
  const checker = program.getTypeChecker()
  const interfaces = program.getSourceFile(source).statements.filter(ts.isInterfaceDeclaration)

  function field(kind, name) {
    const spec = interfaces.find((node) => node.name.text === `V1alpha1${kind}Spec`)
    const member = spec.members.find((node) => node.name.text === name)
    return fieldData(member, specSchema(kind), checker)
  }

  test('keeps Azure and Block experiments available to schedules and both workflow node types', () => {
    const specs = experimentSpecs(program.getSourceFile(source))
    for (const [kind, key] of [
      ['AzureChaos', 'azureChaos'],
      ['BlockChaos', 'blockChaos'],
    ]) {
      expect(specs.find((spec) => spec.kind === kind)).toMatchObject({
        workflowField: key,
        scheduleField: key,
        scheduledNodeField: key,
      })
    }
    expect(field('BlockChaos', 'volumeName').required).toBe(true)
    expect(field('BlockChaos', 'delay').when).toBe("action=='delay'")
  })

  test('keeps server defaults separate from the initial value, even for zero', () => {
    expect(field('NetworkChaos', 'partitionBehavior')).toMatchObject({ value: '', serverDefault: 'drop' })
    const stressors = field('StressChaos', 'stressors')
    const memory = stressors.children.find(({ label }) => label === 'memory')
    expect(memory.required).toBeUndefined()
    expect(memory.children).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'workers', required: true, maximum: 8192 }),
        expect.objectContaining({ label: 'oomScoreAdj', minimum: -1000, maximum: 1000, value: '', serverDefault: 0 }),
      ]),
    )
  })

  function machine(action, name) {
    return field('PhysicalMachineChaos', action).children.find((child) => child.label === name)
  }

  test('prefills new forms without introducing server defaults', () => {
    const direction = { field: 'select', items: ['to', 'from', 'both'], value: 'to' }
    expect(field('NetworkChaos', 'direction')).toMatchObject({ ...direction, serverDefault: 'to' })
    const partition = machine('network-partition', 'direction')
    expect(partition).toMatchObject({ ...direction, required: true })
    expect(partition.serverDefault).toBeUndefined()
    expect(machine('disk-fill', 'fill-by-fallocate')).toMatchObject({ value: false, items: [true, false] })
    expect(machine('redis-stop', 'flushConfig').value).toBe('')
    expect(machine('network-loss', 'percent').value).toBe('1')
    expect(machine('disk-read-payload', 'payload-process-num')).toMatchObject({
      required: true,
      minimum: 1,
      maximum: 255,
      value: 1,
    })
    expect(field('HTTPChaos', 'port')).toMatchObject({ value: 80, required: true, minimum: 1 })
    expect(field('HTTPChaos', 'path').value).toBe('*')
    expect(field('IOChaos', 'percent')).toMatchObject({ minimum: 0, maximum: 100, value: 100, serverDefault: 100 })
    expect(field('KernelChaos', 'failKernRequest').children).toContainEqual(
      expect.objectContaining({ label: 'failtype', field: 'select', items: [0, 1, 2], value: 0 }),
    )
  })

  test('uses the choices of each physical machine action, including embedded fields', () => {
    for (const action of [
      'network-delay',
      'network-loss',
      'network-duplicate',
      'network-corrupt',
      'network-partition',
    ]) {
      expect(machine(action, 'ip-protocol')).toMatchObject({ items: ['tcp', 'udp', 'icmp', 'all'], value: 'all' })
    }
    for (const action of ['kafka-fill', 'kafka-flood', 'kafka-io']) {
      expect(machine(action, 'authMechanism').items).toEqual(['sasl/plain', 'sasl/scram-sha-256', 'sasl/scram-sha-512'])
    }
    for (const action of ['http-delay', 'http-abort']) {
      expect(machine(action, 'target').items).toEqual(['Request', 'Response'])
    }
    expect(machine('redis-expiration', 'option').items).toEqual(['XX', 'NX', 'GT', 'LT'])
    expect(machine('jvm-stress', 'mem-type').items).toEqual(['heap', 'stack'])
    expect(machine('jvm-mysql', 'mysqlConnectorVersion').items).toEqual(['5', '8'])
    expect(machine('jvm-stress', 'port').value).toBe('')
  })

  test('limits required fields to the relevant actions', () => {
    const mapping = field('DNSChaos', 'domainIpMapping')
    expect(mapping).toMatchObject({ when: "action=='static'", required: true })
    expect(mapping.helperText).not.toMatch(/Optional|\+ui:/)
    expect(field('IOChaos', 'errno')).toMatchObject({ when: "action=='fault'", required: true, minimum: 1 })
    expect(field('JVMChaos', 'memType')).toMatchObject({ when: "action=='stress'", items: ['stack', 'heap'] })
    expect(field('JVMChaos', 'mysqlConnectorVersion')).toMatchObject({ items: ['5', '8'], required: true })
    expect(field('JVMChaos', 'port').value).toBe(9277)
    expect(field('JVMChaos', 'exception').required).toBeUndefined()
    const ruleData = field('JVMChaos', 'ruleData')
    expect(ruleData).toMatchObject({ when: "action=='ruleData'", required: true, multiline: true })
    expect(ruleData.helperText).not.toMatch(/Optional|\+ui:/)
    expect(field('AzureChaos', 'lun')).toMatchObject({ when: "action=='disk-detach'", required: true })
  })

  test('reads required and single-choice fields from a nested CRD schema', () => {
    const patch = field('HTTPChaos', 'patch')
    const body = patch.children.find(({ label }) => label === 'body')
    expect(body.required).toBeUndefined()
    expect(body.children).toMatchObject([
      { label: 'type', field: 'select', items: ['JSON'], value: '', required: true },
      { label: 'value', required: true, multiline: true },
    ])
    expect(field('HTTPChaos', 'replace').children).toContainEqual(
      expect.objectContaining({ label: 'body', field: 'text', format: 'byte' }),
    )
  })

  test('marks only the annotated physical machine parameters as multiline', () => {
    for (const [action, name] of [
      ['jvm-rule-data', 'rule-data'],
      ['file-append', 'data'],
      ['process', 'recoverCmd'],
      ['kafka-fill', 'reloadCommand'],
      ['user_defined', 'attackCmd'],
      ['user_defined', 'recoverCmd'],
    ]) {
      const param = machine(action, name)
      expect(param).toMatchObject({ field: 'text', multiline: true, value: '' })
      expect(param.helperText).not.toContain('+ui:')
    }
    expect(machine('file-append', 'file-name').multiline).toBeUndefined()
  })

  test('rejects multiline markers on non-text fields', () => {
    const file = ts.createSourceFile(
      'fields.ts',
      `interface Fields {
      /** +ui:form:multiline */
      value: string
    }`,
      ts.ScriptTarget.Latest,
      true,
    )
    const node = file.statements[0].members[0]
    for (const value of [{ type: 'integer' }, { type: 'string', enum: ['to'] }, { type: 'string', format: 'byte' }]) {
      expect(() => fieldData(node, { properties: { value } }, checker)).toThrow('+ui:form:multiline')
    }
  })

  test('retains array enums and the original regular expression', () => {
    expect(field('IOChaos', 'methods')).toMatchObject({
      field: 'label',
      items: expect.arrayContaining(['read', 'write']),
      freeSolo: true,
      value: [],
    })
    const delay = field('NetworkChaos', 'delay')
    expect(delay.when).toBe("action=='delay'")
    const latency = delay.children.find(({ label }) => label === 'latency')
    expect(latency.required).toBe(true)
    expect('1.5ms').toMatch(new RegExp(latency.pattern))
    expect('1x5ms').not.toMatch(new RegExp(latency.pattern))
    expect(field('IOChaos', 'volumePath')).toMatchObject({ required: true, minLength: 1 })
  })

  test('resolves each physical machine action against its own parameter schema', () => {
    const action = field('PhysicalMachineChaos', 'http-delay')
    expect(action.when).toBe("action=='http-delay'")
    expect(action.children).toContainEqual(expect.objectContaining({ label: 'port', minimum: 1, maximum: 65535 }))
    expect(action.children).toContainEqual(
      expect.objectContaining({ label: 'proxy_ports', field: 'numbers', required: true }),
    )
    expect(field('PhysicalMachineChaos', 'disk-fill').children).toContainEqual(
      expect.objectContaining({ label: 'path', minLength: 1 }),
    )
  })

  test('rejects UI ranges that contradict the CRD or the initial value', () => {
    const file = ts.createSourceFile(
      'limit.ts',
      `interface Fields {
      /** +ui:form:minimum=1
       * +ui:form:default=0
       */
      count?: number
    }`,
      ts.ScriptTarget.Latest,
      true,
    )
    const count = file.statements[0].members[0]
    const spec = { properties: { count: { type: 'integer', minimum: 2 } } }
    expect(() => fieldData(count, spec, checker)).toThrow('Invalid minimum')
    delete spec.properties.count.minimum
    expect(() => fieldData(count, spec, checker)).toThrow('Invalid range or initial value')
  })

  test('uses UI markers for plain fields and preserves typed defaults', () => {
    const file = ts.createSourceFile(
      'fields.ts',
      `
      interface Fields {
        /** Direction
         * +ui:form:enum=to;from;both
         * +ui:form:default=to
         */
        direction?: string
        /** +ui:form:default=false */
        enabled?: boolean
        /** +ui:form:default=0 */
        count?: number
        /** +ui:form:default=5 */
        version?: string
        mode?: 'only'
      }`,
      ts.ScriptTarget.Latest,
      true,
    )
    const fields = file.statements[0].members
    const parent = { properties: { direction: {}, enabled: { default: true }, count: {}, version: {}, mode: {} } }
    expect(fields.map((node) => fieldData(node, parent, checker))).toMatchObject([
      { field: 'select', items: ['to', 'from', 'both'], value: 'to', helperText: 'Direction' },
      { value: false, serverDefault: true, items: [true, false] },
      { value: 0 },
      { value: '5' },
      { field: 'select', value: '', items: ['only'] },
    ])
    const conflicting = { properties: { direction: { enum: ['to'] } } }
    expect(() => fieldData(fields[0], conflicting, checker)).toThrow('Invalid enum for direction')
  })
})

test('discovers experiment specs supported by the OpenAPI workflow template', () => {
  const source = ts.createSourceFile(
    'schemas.ts',
    `
      export interface V1alpha1BlockChaosSpec { delay?: string }
      export interface V1alpha1FutureChaosSpec { action?: string }
      export interface V1alpha1UnrelatedChaosSpec { path?: string }
      export interface V1alpha1Template {
        blockChaos?: V1alpha1BlockChaosSpec
        futureChaos?: V1alpha1FutureChaosSpec
        statusCheck?: V1alpha1StatusCheckSpec
        deadline?: string
      }
    `,
    ts.ScriptTarget.Latest,
  )

  expect(experimentSpecs(source).map(({ kind, spec }) => [kind, spec.name.text])).toEqual([
    ['BlockChaos', 'V1alpha1BlockChaosSpec'],
    ['FutureChaos', 'V1alpha1FutureChaosSpec'],
  ])
})

test('generates actions and distinct wrapper fields directly from the OpenAPI types', () => {
  const directory = mkdtempSync(join(tmpdir(), 'chaos-form-catalog-'))
  try {
    const source = join(directory, 'schemas.ts')
    writeFileSync(
      source,
      `
        interface V1LabelSelectorRequirement { key?: string }
        export interface V1alpha1PodSelectorSpec {
          futureList?: string[]
          futureMap?: { [key: string]: string }
          futureTargets?: { [key: string]: string[] }
          /** +ui:form:ignore */
          futureExpressions?: V1LabelSelectorRequirement[]
        }
        export interface V1alpha1PhysicalMachineSelectorSpec { namespaces?: string[] }
        export const FutureAction = { First: 'first', Second: 'second' } as const
        export type FutureAction = (typeof FutureAction)[keyof typeof FutureAction]
        export interface V1alpha1FutureChaosSpec {
          action?: FutureAction
          value?: string
          duration?: string
        }
        export interface V1alpha1Template { futureWorkflow?: V1alpha1FutureChaosSpec }
        export interface V1alpha1ScheduleSpec { futureSchedule?: V1alpha1FutureChaosSpec }
        export interface V1alpha1ChaosOnlyScheduleSpec { futureScheduledNode?: V1alpha1FutureChaosSpec }
      `,
    )
    genForms(source, directory, () => ({
      properties: { action: { type: 'string' }, value: { type: 'string', minLength: 2 } },
    }))

    const catalog = readFileSync(join(directory, 'experiments.ts'), 'utf8')
    const generated = JSON.parse(catalog.split('const experiments = ')[1].split(' as const')[0])

    const selectors = readFileSync(join(directory, 'selectors.ts'), 'utf8')
    expect(JSON.parse(selectors.split('selectorFields = ')[1].split(' as const')[0])).toEqual({
      k8s: { futureList: 'list', futureMap: 'map', futureTargets: 'targets', futureExpressions: 'expressions' },
      physic: { namespaces: 'list' },
    })
    expect(generated.FutureChaos).toEqual({
      workflowField: 'futureWorkflow',
      scheduleField: 'futureSchedule',
      scheduledNodeField: 'futureScheduledNode',
      hasSelector: false,
      hasDuration: true,
      hasAction: true,
      actions: ['first', 'second'],
    })
    const form = readFileSync(join(directory, 'FutureChaos.ts'), 'utf8')
    expect(form).not.toContain('export const actions')
    expect(JSON.parse(form.split('export const data = ')[1])).toMatchObject([
      { field: 'text', label: 'value', minLength: 2 },
    ])
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
