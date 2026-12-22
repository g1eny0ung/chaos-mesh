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
import _ from 'lodash'
import type { FieldValues } from 'react-hook-form'
import { v4 as uuidv4 } from 'uuid'

import { formatRequestHeaders, scheduleInitialValues } from '@/components/AutoForm/data'

import { validateWorkflowExperiment, validateWorkflowStatusCheck } from '@/lib/experimentImport'
import { isResourceName, readResourceMetadata } from '@/lib/resourceMetadata'
import { isPositiveDuration } from '@/lib/scheduleExpression'
import { loadYaml } from '@/lib/yaml'

import type { Template, WorkflowDocument, WorkflowGraph } from './convert'
import { workflowSteps } from './layout'
import { workflowRunMetadata } from './metadata'

function checkWorkflowGraph(entry: string, templates: Template[]) {
  const indices = new Map<string, number>()
  const store: WorkflowGraph['templates'] = {}
  templates.forEach((template, index) => {
    const path = `spec.templates[${index}]`
    if (!_.isPlainObject(template)) throw new Error(`${path}: ${translate('yamlImport.object')}`)
    const { name } = template
    if (typeof name !== 'string' || !name.trim()) throw new Error(`${path}.name: ${translate('validation.name')}`)
    if (!isResourceName(name)) throw new Error(`${path}.name: ${translate('yamlImport.name')}`)
    if (indices.has(name)) throw new Error(`${path}.name: ${translate('yamlImport.duplicateTemplate', { name })}`)
    store[name] = checkTemplateFields(template, path)
    indices.set(name, index)
  })

  // Only a reference to an ancestor is a cycle. Separate branches can reuse a template.
  const active = new Set<string>()
  const visited = new Set<string>()
  function visit(name: string, path: string) {
    if (typeof name !== 'string' || !name.trim()) throw new Error(`${path}: ${translate('validation.name')}`)
    const index = indices.get(name)
    if (index === undefined) throw new Error(`${path}: ${translate('yamlImport.templateNotFound', { name })}`)
    if (active.has(name)) {
      const chain = [...active, name]
      const names = chain.slice(chain.indexOf(name)).join(' → ')
      throw new Error(`${path}: ${translate('newWorkflow.exportError.cycle', { names })}`)
    }
    if (visited.has(name)) return

    active.add(name)
    const { children } = templates[index]
    const childPath = `spec.templates[${index}].children`
    if (children !== undefined && !Array.isArray(children))
      throw new Error(`${childPath}: ${translate('yamlImport.list')}`)
    children?.forEach((child, i) => visit(child, `${childPath}[${i}]`))
    active.delete(name)
    visited.add(name)
  }

  visit(entry, 'spec.entry')
  for (const [name, index] of indices) {
    if (!visited.has(name)) {
      throw new Error(`spec.templates[${index}].name: ${translate('yamlImport.unreachableTemplate', { name })}`)
    }
  }
  return store
}

function checkFields(source: object, path: string, allowed: string[]) {
  for (const [key, value] of Object.entries(source)) {
    if (allowed.includes(key)) continue
    if ((key === 'children' || key === 'conditionalBranches') && Array.isArray(value) && !value.length) continue
    if (key === 'abortWithStatusCheck' && value === false) continue
    throw new Error(`${path}.${key}: ${translate('yamlImport.unsupported')}`)
  }
}

function checkTemplateFields(template: Template, path: string) {
  const type = template.templateType
  if (typeof type !== 'string' || !type.trim())
    throw new Error(`${path}.templateType: ${translate('yamlImport.missing')}`)
  if (type === 'Suspend' && template.deadline === undefined)
    throw new Error(`${path}.deadline: ${translate('validation.deadline')}`)
  if (template.deadline !== undefined && !isPositiveDuration(template.deadline))
    throw new Error(`${path}.deadline: ${translate('validation.positiveDuration')}`)
  const allowed = ['name', 'templateType', 'deadline']
  let values: FieldValues = { name: template.name, templateType: type, deadline: template.deadline }
  if (type === 'Serial' || type === 'Parallel') {
    allowed.push('children')
  } else if (type === 'StatusCheck') {
    allowed.push('statusCheck', 'abortWithStatusCheck')
    if (!_.isPlainObject(template.statusCheck))
      throw new Error(`${path}.statusCheck: ${translate('yamlImport.object')}`)
    if (!_.isPlainObject(template.statusCheck?.http))
      throw new Error(`${path}.statusCheck.http: ${translate('yamlImport.object')}`)
    if (template.abortWithStatusCheck !== undefined && typeof template.abortWithStatusCheck !== 'boolean') {
      throw new Error(`${path}.abortWithStatusCheck: ${translate('yamlImport.type', { type: 'boolean' })}`)
    }
    validateWorkflowStatusCheck(template.statusCheck!, `${path}.statusCheck`)
    values = {
      ...values,
      ..._.pick(template, ['statusCheck', 'abortWithStatusCheck']),
      requestHeaders: formatRequestHeaders(template.statusCheck?.http?.headers),
    }
  } else if (type !== 'Suspend') {
    if (type === 'Schedule') {
      const schedule = template.schedule
      if (!schedule || !_.isPlainObject(schedule))
        throw new Error(`${path}.schedule: ${translate('yamlImport.object')}`)
      if (typeof schedule.type !== 'string' || !schedule.type.trim())
        throw new Error(`${path}.schedule.type: ${translate('yamlImport.missing')}`)
    }
    const experiment = validateWorkflowExperiment(template, path)
    allowed.push(experiment.field)
    values = {
      ...experiment.values,
      ...values,
      templateType: experiment.kind,
      ...(type === 'Schedule' && {
        scheduled: true,
        ..._.pick(template.schedule, Object.keys(scheduleInitialValues)),
      }),
    }
  }
  checkFields(template, path, allowed)
  return values
}

export function workflowToFlow(workflow: string | WorkflowDocument): WorkflowGraph {
  const doc = typeof workflow === 'string' ? (loadYaml(workflow) as WorkflowDocument | undefined) : workflow
  if (doc?.apiVersion !== undefined && doc.apiVersion !== 'chaos-mesh.org/v1alpha1')
    throw new Error(`apiVersion: ${translate('yamlImport.version')}`)
  if (doc?.kind !== undefined && doc.kind !== 'Workflow')
    throw new Error(`kind: ${translate('yamlImport.oneOf', { choices: 'Workflow' })}`)
  const metadata = readResourceMetadata(doc?.metadata === undefined ? {} : doc.metadata)
  const spec = doc?.spec
  if (!spec || !_.isPlainObject(spec)) throw new Error(`spec: ${translate('yamlImport.object')}`)

  checkFields(spec, 'spec', ['entry', 'templates'])
  const { entry, templates } = spec
  if (!Array.isArray(templates)) throw new Error(`spec.templates: ${translate('yamlImport.list')}`)
  const store = checkWorkflowGraph(entry, templates)
  const { steps } = workflowSteps(spec, () => uuidv4())

  return { metadata: workflowRunMetadata(metadata, 'import'), templates: store, nodes: steps, edges: [] }
}
