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

import { typeTextToFieldType, typeTextToInitialValue } from './factory.js'
import { experimentSpecs, genForms } from './index.js'

describe('openapi => factory', () => {
  test('typeTextToFieldType', () => {
    expect(typeTextToFieldType('string')).toBe('text')
    expect(typeTextToFieldType('string[]')).toBe('label')
    expect(typeTextToFieldType('number[]')).toBe('numbers')
    expect(typeTextToFieldType('{ [key: string]: string }')).toBe('text-text')
    expect(typeTextToFieldType('string[][]')).toBe('text-label')
    expect(typeTextToFieldType('{ [key: string]: string[] }')).toBe('text-label')
    expect(typeTextToFieldType('number')).toBe('number')
    expect(typeTextToFieldType('boolean')).toBe('select')
    expect(() => typeTextToFieldType('unknown')).toThrow()
  })

  test('typeTextToInitialValue', () => {
    expect(typeTextToInitialValue('string').text).toBe('')
    expect(typeTextToInitialValue('string[]').elements).toBeInstanceOf(Array)
    expect(typeTextToInitialValue('number[]').elements).toBeInstanceOf(Array)
    expect(typeTextToInitialValue('string[][]').properties.length).toBe(0)
    expect(typeTextToInitialValue('{ [key: string]: string }').properties.length).toBe(0)
    expect(typeTextToInitialValue('{ [key: string]: string[] }').properties.length).toBe(0)
    expect(typeTextToInitialValue('number').text).toBe('0')
    expect(typeTextToInitialValue('boolean').kind).toBe(ts.SyntaxKind.FalseKeyword)
    expect(() => typeTextToInitialValue('other')).toThrow()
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
    genForms(source, directory)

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
    expect(readFileSync(join(directory, 'FutureChaos.ts'), 'utf8')).toContain('label: "value"')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
