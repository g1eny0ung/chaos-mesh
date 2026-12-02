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
import type { ExperimentKind } from '@/formik/experiments'
import type { V1alpha1Template } from '@/openapi/index.schemas'
import type { NodeExperiment } from '@/zustand/workflow'
import type { Edge, Node } from '@xyflow/react'
import * as yaml from 'js-yaml'
import _ from 'lodash'
import { v4 as uuidv4 } from 'uuid'

import { scheduleInitialValues } from '@/components/AutoForm/data'
import type { ScheduleSpecific } from '@/components/Schedule/types'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { decodeKubernetesSpec, encodeKubernetesSpec } from '@/lib/kubernetesSpec'
import { decodePhysicalMachineSpec, encodePhysicalMachineSpec } from '@/lib/physicalMachineSpec'
import { loadYaml } from '@/lib/yaml'

import { layoutWorkflow } from './layout'

export enum SpecialTemplateType {
  Serial = 'Serial',
  Parallel = 'Parallel',
  Suspend = 'Suspend',
  StatusCheck = 'StatusCheck',
}

export interface Template extends Pick<V1alpha1Template, 'statusCheck' | 'abortWithStatusCheck'> {
  name: string
  templateType: SpecialTemplateType | ExperimentKind | 'Schedule'
  deadline?: string
  schedule?: { type: string; [key: string]: any } & ScheduleSpecific
  children?: string[]
}

export function nodeExperimentToTemplate(node: NodeExperiment): Template {
  const { id: _id, kind: _kind, name, templateType, deadline, scheduled, ...rest } = JSON.parse(JSON.stringify(node))

  if (templateType === SpecialTemplateType.StatusCheck) {
    return {
      name,
      templateType,
      ...(deadline && { deadline }),
      ..._.pick(rest, ['statusCheck', 'abortWithStatusCheck']),
    }
  }

  const definition = experimentDefinition(templateType)
  const isHost = templateType === 'PhysicalMachineChaos'
  if (scheduled) {
    const field = definition?.scheduledNodeField
    if (!field) throw new Error(`Workflow schedules do not support ${templateType}.`)
    const { schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds, ...spec } = rest

    return {
      name,
      templateType: 'Schedule',
      deadline,
      schedule: {
        schedule,
        historyLimit,
        concurrencyPolicy,
        startingDeadlineSeconds,
        type: templateType,
        [field]: isHost ? encodePhysicalMachineSpec(spec) : encodeKubernetesSpec(templateType, spec),
      },
    }
  }

  const fieldName = definition?.workflowField

  return {
    name,
    templateType,
    deadline,
    ...(fieldName && {
      [fieldName]: isHost ? encodePhysicalMachineSpec(rest) : encodeKubernetesSpec(templateType, rest),
    }),
  }
}

export function flowToWorkflow(nodes: Node<any>[], edges: Edge<any>[], storeTemplates: Record<string, NodeExperiment>) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const childrenByParent = _.groupBy(nodes, 'parentId')
  const topLevel = nodes.filter((node) => !node.parentId)
  const next = new Map<string, Node<any>>()
  const previous = new Map<string, Node<any>>()
  const invalid = (error: string, names: string[]) => ({ error, names: names.join(', ') })

  for (const node of nodes) {
    if (!Object.hasOwn(storeTemplates, node.data.name)) {
      return invalid('unsavedNode', [node.data.name || node.data.kind || node.id])
    }
  }

  for (const { source, target } of edges) {
    const from = nodeById.get(source)
    const to = nodeById.get(target)

    if (!from || !to) {
      return invalid('missingEndpoint', [from?.data.name ?? source, to?.data.name ?? target])
    }

    if (from.parentId || to.parentId) {
      const parent = from.parentId && nodeById.get(from.parentId)
      if (
        parent &&
        parent.id === to.parentId &&
        storeTemplates[parent.data.name].templateType === SpecialTemplateType.Serial
      ) {
        const siblings = childrenByParent[parent.id]
        const nextSerialSibling = siblings[siblings.indexOf(from) + 1]
        if (nextSerialSibling === to) continue
      }

      return invalid('groupLink', [from.data.name, to.data.name])
    }

    if (next.has(source) || previous.has(target)) {
      const fork = next.get(source)
      return invalid(
        'branch',
        fork
          ? [from.data.name, fork.data.name, to.data.name]
          : [previous.get(target)!.data.name, from.data.name, to.data.name],
      )
    }

    next.set(source, to)
    previous.set(target, from)
  }

  const starts = topLevel.filter((node) => !previous.has(node.id))
  if (starts.length > 1) {
    return invalid(
      'multipleStarts',
      starts.map((node) => node.data.name),
    )
  }

  const chain: Node<any>[] = []
  for (let node: Node<any> | undefined = starts[0]; node; node = next.get(node.id)) {
    chain.push(node)
  }

  if (chain.length < topLevel.length) {
    return invalid(
      'cycle',
      _.difference(topLevel, chain).map((node) => node.data.name),
    )
  }

  const templates = new Map<string, Template>()
  const reachable = [...chain]
  for (const node of reachable) {
    const original = storeTemplates[node.data.name]
    const { name, templateType } = original

    if (templateType === SpecialTemplateType.Serial || templateType === SpecialTemplateType.Parallel) {
      const children = childrenByParent[node.id] ?? []
      const childNames = children.map((child) => child.data.name)
      const existing = templates.get(name)
      if (existing && !_.isEqual(existing.children, childNames)) {
        return invalid('conflictingGroup', [name])
      }
      templates.set(name, { name, templateType, deadline: original.deadline, children: childNames })
      reachable.push(...children)
    } else if (!templates.has(name)) {
      templates.set(name, nodeExperimentToTemplate(original))
    }
  }

  if (reachable.length !== nodes.length || !chain.length) {
    return invalid(
      'unreachable',
      _.difference(nodes, reachable).map((node) => node.data.name),
    )
  }

  let entry = chain[0].data.name as string
  const definitions = Array.from(templates.values())
  if (chain.length > 1 || !templates.get(entry)!.children) {
    entry = 'entry'
    for (let suffix = 1; templates.has(entry); suffix++) {
      entry = `entry-${suffix}`
    }
    definitions.unshift({
      name: entry,
      templateType: SpecialTemplateType.Serial,
      children: chain.map((node) => node.data.name),
    })
  }

  return yaml.dump({
    apiVersion: 'chaos-mesh.org/v1alpha1',
    kind: 'Workflow',
    spec: { entry, templates: definitions },
  })
}

export function templateToNodeExperiment(t: Template, scheduled?: boolean): NodeExperiment {
  let result

  if (scheduled) {
    const { type, schedule, historyLimit, concurrencyPolicy, startingDeadlineSeconds, ...rest } = t['schedule']!
    const fieldName = experimentDefinition(type)?.scheduledNodeField
    if (!fieldName) throw new Error(`Workflow schedules do not support ${type}.`)
    const chaos = rest[fieldName]

    result = {
      kind: type,
      name: t.name,
      templateType: type,
      deadline: t.deadline,
      scheduled: true,
      ..._.defaults(
        {
          schedule,
          historyLimit,
          concurrencyPolicy,
          startingDeadlineSeconds,
        },
        scheduleInitialValues,
      ),
      ...chaos,
    }
  } else {
    const fieldName = experimentDefinition(t.templateType)?.workflowField

    result = {
      kind: t.templateType,
      name: t.name,
      templateType: t.templateType,
      deadline: t.deadline,
      ...(t.templateType === SpecialTemplateType.StatusCheck && _.pick(t, ['statusCheck', 'abortWithStatusCheck'])),
      ...(fieldName && (t as any)[fieldName]),
    }
  }

  if (result.kind === 'PhysicalMachineChaos') {
    const { scope, spec } = decodePhysicalMachineSpec(result)
    return { ...result, ...scope, ...spec }
  }

  return decodeKubernetesSpec(result.kind, result)
}

export function workflowToFlow(workflow: string) {
  const { entry, templates }: { entry: string; templates: Template[] } = (loadYaml(workflow) as any).spec
  const store = _.mapValues(_.keyBy(templates, 'name'), (template) =>
    templateToNodeExperiment(template, template.templateType === 'Schedule'),
  )
  const { nodes, edges } = layoutWorkflow(
    { entry, templates: templates.map(({ name, templateType, children }) => ({ name, templateType, children })) },
    () => uuidv4(),
  )

  return { store, nodes, edges }
}
