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
import type { Connection, XYPosition } from '@xyflow/react'
import type { FieldValues } from 'react-hook-form'
import { v4 as uuid } from 'uuid'

import type { WorkflowGraph } from './convert'
import { type WorkflowStep, indexSteps } from './layout'

export type Insertion =
  { parentId: string } | { after: string } | { before: string } | { parallel: string } | { position: XYPosition }

export interface NodeEditor {
  id?: string
  kind: string
  act?: string
  insert?: Insertion
}

function withoutUnusedTemplates(nodes: WorkflowStep[], templates: WorkflowGraph['templates']) {
  const used = new Set(nodes.map((node) => node.name))
  return Object.fromEntries(Object.entries(templates).filter(([name]) => used.has(name)))
}

function uniqueName(base: string, templates: WorkflowGraph['templates'], suffix = '') {
  for (let i = 0; ; i++) {
    const tail = suffix + (i ? `-${i + 1}` : '')
    const name = base.slice(0, 253 - tail.length).replace(/[-.]+$/, '') + tail
    if (!Object.hasOwn(templates, name)) return name
  }
}

// A structural edit belongs to one occurrence. Fork shared groups on its
// path to the root so every template still has one unambiguous child list.
function separateGroup(graph: WorkflowGraph, parentId?: string): WorkflowGraph {
  if (!parentId) return graph
  const parent = graph.nodes.find((node) => node.id === parentId)
  if (!parent || !graph.nodes.some((node) => node !== parent && node.name === parent.name)) return graph
  const name = uniqueName(parent.name, graph.templates, '-copy')
  return separateGroup(
    {
      ...graph,
      nodes: graph.nodes.map((node) => (node === parent ? { ...node, name } : node)),
      templates: { ...graph.templates, [name]: { ...graph.templates[parent.name], name } },
    },
    parent.parentId,
  )
}

function insertStep(graph: WorkflowGraph, step: WorkflowStep, insert?: Insertion): WorkflowGraph {
  const { nodes, edges, templates } = graph
  if (insert && 'position' in insert) return { ...graph, nodes: [...nodes, { ...step, position: insert.position }] }
  if (insert && 'parentId' in insert) {
    return separateGroup({ ...graph, nodes: [...nodes, { ...step, parentId: insert.parentId }] }, insert.parentId)
  }

  const { byId, next } = indexSteps(nodes, edges)
  if (!insert) {
    const ends = nodes.filter((n) => !n.parentId && !next.has(n.id))
    if (ends.length !== 1) return { ...graph, nodes: [...nodes, step] }
    insert = { after: ends[0].id }
  }
  const parallel = 'parallel' in insert
  const before = 'before' in insert
  const anchor = byId.get('parallel' in insert ? insert.parallel : 'before' in insert ? insert.before : insert.after)!
  const parent = anchor.parentId ? byId.get(anchor.parentId) : undefined
  const index = nodes.indexOf(anchor)
  const updated = [...nodes]

  // Wrap only the affected step. Its incoming and outgoing links now belong
  // to the group, so the rest of the sequence stays connected.
  if ((parent?.kind === 'Parallel') !== parallel) {
    const kind = parallel ? 'Parallel' : 'Serial'
    const name = uniqueName(kind.toLowerCase(), templates)
    const group = { id: uuid(), kind, name, parentId: anchor.parentId, position: anchor.position }
    const existing = { ...anchor, parentId: group.id, position: undefined }
    const added = { ...step, parentId: group.id, position: undefined }
    updated.splice(index, 1, group, ...(before ? [added, existing] : [existing, added]))
    const replace = (id: string) => (id === anchor.id ? group.id : id)
    return separateGroup(
      {
        ...graph,
        nodes: updated,
        templates: { ...templates, [name]: { name, templateType: kind } },
        edges: edges.map((edge) => ({ ...edge, source: replace(edge.source), target: replace(edge.target) })),
      },
      anchor.parentId,
    )
  }

  updated.splice(index + Number(!before), 0, { ...step, parentId: anchor.parentId, position: undefined })
  if (anchor.parentId) return separateGroup({ ...graph, nodes: updated }, anchor.parentId)

  const side = before ? 'target' : 'source'
  const links = edges.map((edge) => (edge[side] === anchor.id ? { ...edge, [side]: step.id } : edge))
  links.push({ id: uuid(), source: before ? step.id : anchor.id, target: before ? anchor.id : step.id })
  return { ...graph, nodes: updated, edges: links }
}

export function saveNode(graph: WorkflowGraph, editor: NodeEditor, values: FieldValues) {
  const name = values.name.trim()
  const kind = values.scheduled ? 'Schedule' : values.templateType
  const templates = { ...graph.templates, [name]: { ...values, name } }
  if (editor.id) {
    const original = graph.nodes.find((node) => node.id === editor.id)!
    if (original.name === name) {
      const nodes =
        original.kind === kind
          ? graph.nodes
          : graph.nodes.map((node) => (node.name === name ? { ...node, kind } : node))
      return { ...graph, nodes, templates }
    }
    const nodes = graph.nodes.map((node) => (node === original ? { ...node, name, kind } : node))
    return separateGroup({ ...graph, nodes, templates: withoutUnusedTemplates(nodes, templates) }, original.parentId)
  }
  return insertStep({ ...graph, templates }, { id: uuid(), name, kind }, editor.insert)
}

export function copyNode(graph: WorkflowGraph, original: WorkflowStep) {
  const names = new Map<string, string>()
  const templates = { ...graph.templates }
  const { children } = indexSteps(graph.nodes, graph.edges)
  const copies: WorkflowStep[] = []
  function copy({ name: source, kind, id }: WorkflowStep, parentId?: string) {
    let name = names.get(source)
    if (!name) {
      name = uniqueName(source, templates, '-copy')
      templates[name] = { ...templates[source], name }
      names.set(source, name)
    }
    const clone = { id: uuid(), name, kind, parentId }
    copies.push(clone)
    children.get(id)?.forEach((child) => copy(child, clone.id))
  }
  copy(original, original.parentId)
  const nodes = [...graph.nodes]
  nodes.splice(nodes.indexOf(original) + 1, 0, ...copies)
  if (original.parentId) return separateGroup({ ...graph, templates, nodes }, original.parentId)
  const clone = copies[0]
  const edges = graph.edges.map((edge) => (edge.source === original.id ? { ...edge, source: clone.id } : edge))
  edges.push({ id: uuid(), source: original.id, target: clone.id })
  return { ...graph, templates, nodes, edges }
}

// Move a whole subtree by reordering its siblings. Root slots additionally
// own their incoming/outgoing links and any manually placed starting point.
export function moveStep(graph: WorkflowGraph, siblings: WorkflowStep[], from: number, to: number) {
  if (from === to || !siblings[from] || !siblings[to]) return graph
  const order = [...siblings]
  order.splice(to, 0, ...order.splice(from, 1))
  const replacements = new Map(siblings.map((step, i) => [step.id, order[i]]))
  const nodes = graph.nodes.map((step) => {
    const replacement = replacements.get(step.id)
    return replacement ? { ...replacement, position: step.position } : step
  })
  if (siblings[from].parentId) return separateGroup({ ...graph, nodes }, siblings[from].parentId)
  const replace = (id: string) => replacements.get(id)?.id ?? id
  const edges = graph.edges.map((edge) => ({ ...edge, source: replace(edge.source), target: replace(edge.target) }))
  return { ...graph, nodes, edges }
}

export function removeElements(graph: WorkflowGraph, deleted: { nodes: { id: string }[]; edges: { id: string }[] }) {
  const removed = new Set(deleted.nodes.map((node) => node.id))
  const disconnected = new Set(deleted.edges.map((edge) => edge.id))
  const { byId, children, next } = indexSteps(graph.nodes, graph.edges)
  const parents = new Set(deleted.nodes.map(({ id }) => byId.get(id)?.parentId))
  for (const id of removed) children.get(id)?.forEach((child) => removed.add(child.id))
  const nodes = graph.nodes.filter((node) => !removed.has(node.id))
  const edges = graph.edges.flatMap((edge) => {
    if (removed.has(edge.source)) return []
    if (!removed.has(edge.target)) return disconnected.has(edge.id) ? [] : [edge]
    let target: string | undefined = edge.target
    while (target && removed.has(target)) target = next.get(target)?.target
    return target ? [{ ...edge, target }] : []
  })
  let result = { ...graph, nodes, edges, templates: withoutUnusedTemplates(nodes, graph.templates) }
  for (const parentId of parents) result = separateGroup(result, parentId)
  return result
}

export function connectSteps(graph: WorkflowGraph, { source, target }: Connection) {
  const { nodes, edges } = graph
  const { byId, children, next, previous } = indexSteps(nodes, edges)
  // A visible handle can be the boundary of several nested groups.
  function endpoint(id: string, outgoing: boolean) {
    let step = byId.get(id)!
    while (step.parentId) {
      const parent = byId.get(step.parentId)!
      const items = children.get(parent.id)!
      const neighbor = items[items.indexOf(step) + (outgoing ? 1 : -1)]
      if (parent.kind === 'Serial' && neighbor) return { step, neighbor }
      step = parent
    }
    const other = outgoing ? next.get(step.id)?.target : previous.get(step.id)?.source
    return { step, neighbor: other ? byId.get(other) : undefined }
  }

  const from = endpoint(source, true)
  const to = endpoint(target, false)
  const root = (step: WorkflowStep) => {
    while (step.parentId) step = byId.get(step.parentId)!
    return step.id
  }
  const start = root(from.step)
  for (let id: string | undefined = root(to.step); id; id = next.get(id)?.target) {
    if (id === start) return 'cycle'
  }

  // A second wire to a loose step adds a branch next to the existing one.
  if (from.neighbor || to.neighbor) {
    const neighbor = from.neighbor ?? to.neighbor!
    const loose = from.neighbor ? to.step : from.step
    if (loose.parentId || next.has(loose.id) || previous.has(loose.id)) return 'branch'
    const rest = { ...graph, nodes: nodes.filter((node) => node.id !== loose.id) }
    return insertStep(rest, loose, neighbor.kind === 'Parallel' ? { parentId: neighbor.id } : { parallel: neighbor.id })
  }
  return { ...graph, edges: [...edges, { id: uuid(), source: from.step.id, target: to.step.id }] }
}
