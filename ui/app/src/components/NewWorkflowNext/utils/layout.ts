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
import type { V1alpha1Template } from '@/openapi/index.schemas'
import type { Edge, Node, XYPosition } from '@xyflow/react'

export enum View {
  NodeWidth = 200,
  NodeHeight = 32,
  PaddingX = 30,
  PaddingY = 16,
  GroupNodeHeaderHeight = 40,
}

export type WorkflowGraphNode = Node<{
  name: string
  index: number
  kind?: string
  children?: React.ReactNode
  type?: string
  width?: number
  height?: number
}>

type PlacedNode = { node: WorkflowGraphNode; width: number; height: number }

type LayoutTemplate = Pick<V1alpha1Template, 'name' | 'templateType' | 'children' | 'conditionalBranches'>

export function layoutWorkflow(
  spec: { entry?: string; templates?: LayoutTemplate[] },
  makeId = (path: string) => path,
) {
  const templates = new Map(spec.templates?.map((template) => [template.name, template]))
  const nodes: WorkflowGraphNode[] = []
  const edges: Edge[] = []
  const ancestors = new Set<string>()

  function place(name: string, position: XYPosition, index: number, parent?: WorkflowGraphNode): PlacedNode {
    const template = templates.get(name)
    const kind = template?.templateType
    const id = makeId(parent ? `${parent.id}.${index}` : 'root')
    const serial = kind === 'Serial'
    const branches = template?.conditionalBranches
    const group = serial || kind === 'Parallel' || (kind === 'Task' && !!branches?.length)
    const node: WorkflowGraphNode = {
      id,
      type: 'flowNode',
      position,
      data: { name, index, kind, children: name },
      ...(parent && { parentId: parent.id, extent: 'parent' }),
    }
    nodes.push(node)

    if (!group || ancestors.has(name)) {
      return { node, width: View.NodeWidth, height: View.NodeHeight }
    }

    node.type = 'groupNode'
    node.data = { name, index, type: kind }
    node.zIndex = -1
    if (parent) node.connectable = parent.data.type === 'Serial'

    ancestors.add(name)
    const children = kind === 'Task' ? branches?.map((branch) => branch.target) : template?.children
    let width = 0
    let height = 0
    const childLayouts: PlacedNode[] = []
    for (const [childIndex, childName] of (children ?? []).entries()) {
      if (!childName) continue

      const child = place(
        childName,
        {
          x: View.PaddingX + (serial ? width : 0),
          y: View.GroupNodeHeaderHeight + View.PaddingY + (serial ? 0 : height),
        },
        childIndex,
        node,
      )
      const previous = childLayouts.at(-1)
      if (serial && previous) {
        edges.push({
          id: makeId(`${previous.node.id}-${child.node.id}`),
          source: previous.node.id,
          target: child.node.id,
        })
      }
      childLayouts.push(child)
      width = serial ? width + child.width + View.PaddingX : Math.max(width, child.width)
      height = serial ? Math.max(height, child.height) : height + child.height + View.PaddingY
    }
    ancestors.delete(name)

    if (serial) {
      for (const child of childLayouts) {
        child.node.position.y += (height - child.height) / 2
      }
    }
    width += serial ? View.PaddingX : View.PaddingX * 2
    height += serial ? View.PaddingY * 2 : View.PaddingY
    node.data.width = width
    node.data.height = height
    return { node, width, height: height + View.GroupNodeHeaderHeight }
  }

  if (spec.entry && templates.has(spec.entry)) place(spec.entry, { x: 100, y: 100 }, 0)
  return { nodes, edges }
}
