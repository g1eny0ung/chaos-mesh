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
 */
import type { CoreNodeState, V1alpha1WorkflowSpec } from '@/openapi/index.schemas'
import { type Edge, MarkerType, type Node, Position, type XYPosition, useViewportStore } from '@xyflow/react'
import { useMemo } from 'react'

// Each occurrence gets its own ID. A template may run more than once.
export interface WorkflowStep {
  id: string
  name: string
  kind: string
  parentId?: string
  position?: XYPosition
}

export function isGroup(kind: string) {
  return kind === 'Serial' || kind === 'Parallel'
}

export function workflowSteps(spec: V1alpha1WorkflowSpec, makeId = (path: string) => path) {
  const templates = new Map(spec.templates?.map((template) => [template.name, template]))
  const steps: (WorkflowStep & { index: number })[] = []
  const ancestors = new Set<string>()

  function visit(name: string, index: number, parentId?: string) {
    const template = templates.get(name)
    const kind = template?.templateType ?? ''
    const id = makeId(parentId ? `${parentId}.${index}` : 'root')
    steps.push({ id, name, kind, parentId, index })
    if (ancestors.has(name)) return
    const children =
      kind === 'Task' ? template?.conditionalBranches?.map((branch) => branch.target) : template?.children
    if (!children?.length) return
    ancestors.add(name)
    children.forEach((child, i) => {
      if (child) visit(child, i, id)
    })
    ancestors.delete(name)
  }

  if (spec.entry && templates.has(spec.entry)) visit(spec.entry, 0)
  return { steps, templates }
}

export type StepState = CoreNodeState | 'Pending' | 'Skipped'

export type StepInfo = {
  kind: string
  action?: string
  duration?: string
  deadline?: string
  schedule?: string
  state?: StepState
  instance?: string
}

export type CanvasNode = Node<{
  step?: WorkflowStep
  info?: StepInfo
  controls?: React.ReactNode
}>

export type CanvasEdge = Edge<{
  turn?: 'split' | 'join'
  after: string
  before: string
  onInsert?: () => void
}>

export function stepSize(vertical: boolean) {
  return { width: vertical ? 168 : 200, height: 68 }
}

const branchGap = 44
const forkGap = 36
const arrow = { type: MarkerType.ArrowClosed, width: 12, height: 12 }

// Measure along the execution axis and across the branches. Rotation only
// changes the card dimensions and the final conversion to canvas coordinates.
interface Block {
  step: WorkflowStep
  items: Block[]
  parallel: boolean
  length: number
  span: number
}

export function indexSteps(steps: WorkflowStep[], links: Edge[]) {
  const byId = new Map<string, WorkflowStep>()
  const children = new Map<string, WorkflowStep[]>()
  for (const step of steps) {
    byId.set(step.id, step)
    if (!step.parentId) continue
    const siblings = children.get(step.parentId) ?? []
    siblings.push(step)
    children.set(step.parentId, siblings)
  }

  const next = new Map<string, Edge>()
  const previous = new Map<string, Edge>()
  for (const edge of links) {
    next.set(edge.source, edge)
    previous.set(edge.target, edge)
  }
  return { byId, children, next, previous }
}

// Only top-level steps have explicit links. Both the canvas and YAML follow
// these chains and use the original child order within each group.
export function executionOrder(steps: WorkflowStep[], links: Edge[]) {
  const { byId, children, next, previous } = indexSteps(steps, links)
  const chains: WorkflowStep[][] = []
  for (const root of steps) {
    if (root.parentId || previous.has(root.id)) continue
    const chain = [root]
    for (let link = next.get(root.id); link; link = next.get(link.target)) chain.push(byId.get(link.target)!)
    chains.push(chain)
  }
  return { byId, children, next, chains }
}

export function stepPath(step: WorkflowStep, byId: Map<string, WorkflowStep>) {
  const path = [step]
  while (step.parentId) {
    step = byId.get(step.parentId)!
    path.unshift(step)
  }
  return path
}

export function layoutWorkflow(steps: WorkflowStep[], links: Edge[], vertical: boolean) {
  const { byId, children, next, chains } = executionOrder(steps, links)
  const size = stepSize(vertical)
  const stepGap = vertical ? 48 : 64
  const point = (along: number, across: number) => (vertical ? { x: across, y: along } : { x: along, y: across })
  const ports = {
    sourcePosition: vertical ? Position.Bottom : Position.Right,
    targetPosition: vertical ? Position.Top : Position.Left,
  }
  let count = 0
  const nodes: CanvasNode[] = []
  const edges: CanvasEdge[] = []
  const centers = new Map<string, XYPosition>()
  const order = new Map<string, { siblings: WorkflowStep[]; index: number }>()
  const recordOrder = (siblings: WorkflowStep[]) =>
    siblings.forEach((step, index) => order.set(step.id, { siblings, index }))
  for (const siblings of children.values()) recordOrder(siblings)

  function group(step: WorkflowStep, items: Block[], parallel: boolean): Block {
    const max = (key: 'length' | 'span') => Math.max(...items.map((item) => item[key]))
    const sum = (key: 'length' | 'span', gap: number) => items.reduce((n, item) => n + item[key] + gap, -gap)
    return {
      step,
      items,
      parallel,
      length: parallel ? max('length') + 2 * forkGap : sum('length', stepGap),
      span: parallel ? sum('span', branchGap) : max('span'),
    }
  }

  function measure(step: WorkflowStep): Block {
    const card: Block = {
      step,
      items: [],
      parallel: false,
      length: vertical ? size.height : size.width,
      span: vertical ? size.width : size.height,
    }
    const items = children.get(step.id)?.map(measure)
    if (!items?.length) return card
    // A conditional task executes before its branches. It has a card of its own.
    if (step.kind === 'Task')
      return group(step, [card, items.length === 1 ? items[0] : group(step, items, true)], false)
    return group(step, items, step.kind === 'Parallel' && items.length > 1)
  }

  // A junction is only an anchor for the wires. It never enters workflow data,
  // selection, keyboard navigation or the editor history.
  function junction(id: string, along: number, across: number) {
    nodes.push({
      id,
      type: 'junction',
      data: {},
      ...ports,
      position: point(along - 1, across - 1),
      width: 2,
      height: 2,
      measured: { width: 2, height: 2 },
      draggable: false,
      connectable: false,
      selectable: false,
      deletable: false,
      focusable: false,
      domAttributes: { 'aria-hidden': true },
    })
    return id
  }

  function wire(source: string, target: string, data?: CanvasEdge['data'], link?: Edge) {
    edges.push({
      id: link?.id ?? `${source}-${target}`,
      type: 'workflow',
      source,
      target,
      data,
      markerEnd: byId.has(target) ? arrow : undefined,
      deletable: !!link,
      ...(!data && { selectable: false, focusable: false, domAttributes: { 'aria-hidden': true } }),
    })
  }

  function place(block: Block, start: number, center: number): { input: string; output: string } {
    const { step, items, length, span, parallel } = block
    centers.set(step.id, point(start + length / 2, center))
    if (!items.length) {
      count++
      nodes.push({
        id: step.id,
        type: 'flowNode',
        position: point(start, center - span / 2),
        ...ports,
        ...size,
        measured: size,
        data: { step },
      })
      return { input: step.id, output: step.id }
    }
    if (parallel) {
      const input = junction(`${step.id}:split`, start, center)
      const output = junction(`${step.id}:join`, start + length, center)
      let offset = center - span / 2
      for (const item of items) {
        const branch = place(item, start + (length - item.length) / 2, offset + item.span / 2)
        wire(input, branch.input, { turn: 'split', after: step.id, before: item.step.id })
        wire(branch.output, output, { turn: 'join', after: item.step.id, before: step.id })
        offset += item.span + branchGap
      }
      return { input, output }
    }
    let offset = start
    let input = ''
    let output = ''
    for (const [index, item] of items.entries()) {
      const child = place(item, offset, center)
      if (index) {
        const after = items[index - 1].step.id
        wire(output, child.input, { after, before: item.step.id }, next.get(after))
      } else input = child.input
      output = child.output
      offset += item.length + stepGap
    }
    return { input, output }
  }

  let offset = 0
  for (const chain of chains) {
    recordOrder(chain)
    const root = chain[0]
    const block = chain.length === 1 ? measure(root) : group(root, chain.map(measure), false)
    const position = root.position
    const start = position ? (vertical ? position.y : position.x) : 0
    const cross = position ? (vertical ? position.x : position.y) : offset
    const center = cross + block.span / 2
    const { input, output } = place(block, start, center)
    // Only exposed forks and joins need a lead. Include both ends in fitView.
    if (!byId.has(input)) wire(junction(`${root.id}:start`, start - forkGap, center), input)
    if (!byId.has(output)) wire(output, junction(`${root.id}:end`, start + block.length + forkGap, center))
    offset = Math.max(offset, cross + block.span + branchGap)
  }
  return { nodes, edges, centers, byId, order, count }
}

const noLinks: Edge[] = []

export function useWorkflowLayout(steps: WorkflowStep[], links = noLinks) {
  const vertical = useViewportStore((state) => state.width > 0 && state.width < 640)
  return useMemo(() => ({ ...layoutWorkflow(steps, links, vertical), vertical }), [steps, links, vertical])
}
