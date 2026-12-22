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
import { translate } from '@/i18n/messages'
import type { V1ObjectMeta, V1alpha1Template, V1alpha1TemplateType } from '@/openapi/index.schemas'
import type { Edge } from '@xyflow/react'
import type { FieldValues } from 'react-hook-form'

import { statusCheckSpec } from '@/components/AutoForm/data'
import { splitSchedule } from '@/components/Schedule/types'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { encodeKubernetesSpec } from '@/lib/kubernetesSpec'
import { encodePhysicalMachineSpec } from '@/lib/physicalMachineSpec'

import { type WorkflowStep, executionOrder, isGroup } from './layout'

export interface WorkflowDraft {
  name: string
  namespace: string
  deadline: string
  entry: string
  sourceDeadline: string
}

export interface WorkflowGraph {
  draft?: WorkflowDraft
  nodes: WorkflowStep[]
  // Only top-level connections are editable. Serial groups follow their child order.
  edges: Edge[]
  templates: Record<string, FieldValues>
  metadata: V1ObjectMeta
}

export interface WorkflowDocument {
  apiVersion: string
  kind: 'Workflow'
  metadata: V1ObjectMeta
  spec: { entry: string; templates: Template[] }
}

export interface Template extends V1alpha1Template {
  name: string
  templateType: V1alpha1TemplateType
}

function nodeExperimentToTemplate(node: FieldValues): Template {
  const { name, templateType, deadline: rawDeadline, scheduled, ...rest } = node
  const deadline = rawDeadline?.trim()

  if (templateType === 'StatusCheck') {
    const { abortWithStatusCheck } = rest
    return {
      name,
      templateType,
      ...(deadline && { deadline }),
      statusCheck: statusCheckSpec(rest),
      ...(abortWithStatusCheck !== undefined && { abortWithStatusCheck }),
    }
  }

  if (templateType === 'JVMChaos') {
    rest.name = rest.ruleName
    delete rest.ruleName
  }

  const definition = experimentDefinition(templateType)
  const isHost = templateType === 'PhysicalMachineChaos'
  if (scheduled) {
    const field = definition?.scheduledNodeField
    if (!field) throw new Error(translate('yamlImport.workflow', { type: templateType }))
    const { settings, parameters: spec } = splitSchedule(rest)
    if (spec.duration) spec.duration = spec.duration.trim()

    return {
      name,
      templateType: 'Schedule',
      ...(deadline && { deadline }),
      schedule: {
        ...settings,
        type: templateType,
        [field]: isHost ? encodePhysicalMachineSpec(spec) : encodeKubernetesSpec(templateType, spec),
      },
    }
  }

  const fieldName = definition?.workflowField

  return {
    name,
    templateType,
    ...(deadline && { deadline }),
    ...(fieldName && {
      [fieldName]: isHost ? encodePhysicalMachineSpec(rest) : encodeKubernetesSpec(templateType, rest),
    }),
  }
}

export function flowToWorkflow({
  nodes,
  edges,
  templates: storeTemplates,
  metadata,
}: WorkflowGraph): WorkflowDocument | { error: string; names: string } {
  const { chains, children } = executionOrder(nodes, edges)
  if (chains.length !== 1) {
    return { error: 'multipleStarts', names: chains.map(([first]) => first.name).join(', ') }
  }

  const chain = chains[0]
  const templates = new Map<string, Template>()
  const reachable = [...chain]
  for (const { id, name } of reachable) {
    if (templates.has(name)) continue
    const original = storeTemplates[name]
    const { templateType } = original
    if (isGroup(templateType)) {
      const items = children.get(id) ?? []
      const deadline = original.deadline?.trim()
      templates.set(name, {
        name,
        templateType,
        ...(deadline && { deadline }),
        children: items.map((child) => child.name),
      })
      reachable.push(...items)
    } else {
      templates.set(name, nodeExperimentToTemplate(original))
    }
  }

  let entry = chain[0].name
  const definitions = Array.from(templates.values())
  if (chain.length > 1) {
    entry = 'entry'
    for (let suffix = 1; templates.has(entry); suffix++) {
      entry = `entry-${suffix}`
    }
    definitions.unshift({
      name: entry,
      templateType: 'Serial',
      children: chain.map((node) => node.name),
    })
  }

  return {
    apiVersion: 'chaos-mesh.org/v1alpha1',
    kind: 'Workflow',
    metadata,
    spec: { entry, templates: definitions },
  }
}
