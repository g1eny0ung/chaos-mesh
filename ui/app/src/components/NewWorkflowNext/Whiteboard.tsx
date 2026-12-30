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
import { useComponentActions } from '@/zustand/component'
import { Box, Stack, Typography } from '@mui/joy'
import { type Connection, type OnNodeDrag, type XYPosition, useReactFlow } from '@xyflow/react'
import { WorkflowIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { type DropTargetMonitor, useDrop } from 'react-dnd'
import { useIntl } from 'react-intl'

import i18n, { T } from '@/components/T'

import BoardToolbar from './BoardToolbar'
import type { ElementDragData } from './Elements/types'
import NodeControl, { type NodeControlProps } from './NodeControl'
import WorkflowCanvas from './WorkflowCanvas'
import { workflowNodeDragType } from './data'
import type { useWorkflowHistory } from './useWorkflowHistory'
import { type Insertion, type NodeEditor, connectSteps, moveStep } from './utils/graph'
import { type CanvasNode, type WorkflowStep, isGroup, stepSize, type useWorkflowLayout } from './utils/layout'

interface WhiteboardProps {
  history: ReturnType<typeof useWorkflowHistory>
  layout: ReturnType<typeof useWorkflowLayout>
  onEdit: (editor: NodeEditor) => void
  selectStep: (step: WorkflowStep) => void
  onAdd: (insert: Insertion) => void
  onDelete: (deleted: { nodes: WorkflowStep[]; edges: { id: string }[] }) => void
  actions: (step: WorkflowStep) => NodeControlProps
  addButton: React.ReactNode
  blocked: boolean
}

export default function Whiteboard({
  history,
  layout,
  onEdit,
  selectStep,
  onAdd,
  onDelete,
  actions,
  addButton,
  blocked,
}: WhiteboardProps) {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const { graph, commit, undo, redo, fit } = history
  const { nodes, templates } = graph
  const { vertical, byId, centers, order } = layout
  const flow = useReactFlow<CanvasNode>()
  const [selected, setSelected] = useState(new Set<string>())
  const [drag, setDrag] = useState<{ id: string; position: XYPosition }>()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'z') return
      if (blocked || event.defaultPrevented) return
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable],[role="dialog"],[role="menu"]')
      )
        return
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [blocked, redo, undo])

  const dropNode = useCallback(
    (item: ElementDragData, monitor: DropTargetMonitor) => {
      const point = monitor.getClientOffset()
      if (!point) return
      const position = flow.screenToFlowPosition(point)
      const hit = flow.getIntersectingNodes({ ...position, width: 1, height: 1 }).find((n) => n.data.step)?.data.step
      const { width, height } = stepSize(vertical)
      let insert: Insertion
      if (!hit) insert = { position: { x: position.x - width / 2, y: position.y - height / 2 } }
      else if (isGroup(hit.kind)) insert = { parentId: hit.id }
      else if (hit.parentId) insert = { parentId: hit.parentId }
      else insert = { after: hit.id }
      onEdit({ ...item, insert })
    },
    [flow, onEdit, vertical],
  )
  const [, drop] = useDrop(() => ({ accept: workflowNodeDragType, drop: dropNode }), [dropNode])

  const onConnect = (connection: Connection) => {
    const result = connectSteps(graph, connection)
    if (typeof result === 'string') {
      const names = [connection.source, connection.target].map((id) => byId.get(id)?.name).join(', ')
      setAlert({ type: 'error', message: <T id={`newWorkflow.connectionError.${result}`} values={{ names }} /> })
      return
    }
    commit(result)
  }

  function select(changes: { id: string; selected: boolean }[]) {
    if (!changes.length) return
    setSelected((current) => {
      const next = new Set(current)
      for (const { id, selected } of changes) {
        if (selected) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const onDragStop: OnNodeDrag<CanvasNode> = (_, node) => {
    setDrag(undefined)
    const { step } = node.data
    if (!step) return
    const { siblings, index } = order.get(step.id)!
    if (!step.parentId && siblings.length === 1) {
      commit(
        { ...graph, nodes: nodes.map((n) => (n.id === step.id ? { ...step, position: node.position } : n)) },
        false,
      )
      return
    }
    const parallel = !!step.parentId && byId.get(step.parentId)?.kind === 'Parallel'
    const axis = vertical !== parallel ? 'y' : 'x'
    const size = stepSize(vertical)
    const middle = node.position[axis] + (axis === 'x' ? size.width : size.height) / 2
    const to = siblings.filter((n) => n !== step && centers.get(n.id)![axis] < middle).length
    if (to !== index) commit(moveStep(graph, siblings, index, to), false)
  }

  const renderedNodes = useMemo(
    () =>
      layout.nodes.map((node) => {
        const { step } = node.data
        if (!step) return node
        const controls = actions(step)
        const template = templates[step.name]
        const info = {
          kind: template.templateType,
          action: template.action,
          deadline: template.deadline,
          duration: template.statusCheck?.duration ?? template.duration,
          schedule: template.scheduled ? template.schedule : undefined,
        }
        return {
          ...node,
          domAttributes: {
            'aria-roledescription': i18n('workflow.nodeRole', intl),
            onKeyDownCapture: (event: React.KeyboardEvent<HTMLDivElement>) => {
              if (event.target !== event.currentTarget || !event.key.startsWith('Arrow')) return
              event.preventDefault()
              event.stopPropagation()
              if (!step.parentId && !event.altKey) return
              if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') controls.onEarlier?.()
              if (event.key === 'ArrowDown' || event.key === 'ArrowRight') controls.onLater?.()
            },
          },
          data: { step, info, controls: <NodeControl {...controls} /> },
        }
      }),
    [layout.nodes, actions, templates, intl],
  )

  const canvasNodes = useMemo(() => {
    if (!drag && !selected.size) return renderedNodes
    return renderedNodes.map((node) => {
      const selectedNode = selected.has(node.id)
      if (node.id === drag?.id) return { ...node, selected: selectedNode, position: drag.position }
      return selectedNode ? { ...node, selected: true } : node
    })
  }, [renderedNodes, selected, drag])

  const edges = useMemo(
    () =>
      layout.edges.map((edge) => {
        if (!edge.data) return edge
        const { after, before, turn } = edge.data
        const source = byId.get(after)!.name
        const target = byId.get(before)!.name
        return {
          ...edge,
          selected: selected.has(edge.id),
          ariaLabel: intl.formatMessage({ id: 'workflow.edgeLabel' }, { source, target }),
          domAttributes: { 'aria-roledescription': i18n('workflow.edgeRole', intl) },
          data: { after, before, turn, onInsert: () => onAdd(turn === 'split' ? { before } : { after }) },
        }
      }),
    [layout.edges, byId, selected, intl, onAdd],
  )
  const empty = !nodes.length
  return (
    <>
      <BoardToolbar history={history} count={layout.count} addButton={addButton} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', isolation: 'isolate' }}>
        <WorkflowCanvas
          ref={(element) => {
            drop(element)
          }}
          id="workflows-whiteboard"
          fit={fit}
          deleteKeyCode={blocked ? null : ['Backspace', 'Delete']}
          zoomOnScroll={!empty}
          zoomOnDoubleClick={!empty}
          panOnDrag={!empty}
          nodes={canvasNodes}
          edges={edges}
          onNodesChange={(changes) => select(changes.getByType('select'))}
          onEdgesChange={(changes) => select(changes.getByType('select'))}
          onNodeDrag={(_, node) => setDrag({ id: node.id, position: node.position })}
          onNodeDragStop={onDragStop}
          onBeforeDelete={async ({ nodes, edges }) => {
            const steps = nodes.flatMap((n) => (n.data.step ? [n.data.step] : []))
            // React Flow includes incident wires. A visible child can carry its
            // entire group's link, which survives deleting just that child.
            const links = steps.length ? edges.filter((edge) => edge.selected) : edges
            if (!blocked && (steps.length || links.length)) onDelete({ nodes: steps, edges: links })
            return false
          }}
          onNodeClick={(event, node) => {
            if (!(event.target as Element).closest('.react-flow__handle,.nodrag') && node.data.step)
              selectStep(node.data.step)
          }}
          onConnect={onConnect}
        />
        {empty && (
          <Stack
            spacing={1}
            sx={{
              position: 'absolute',
              inset: 0,
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              pointerEvents: 'none',
              p: 2,
              '@container board (max-height: 14rem)': { p: 1 },
            }}
          >
            <Box
              sx={{
                display: 'grid',
                placeItems: 'center',
                '@container board (max-height: 14rem)': { display: 'none' },
                width: 48,
                height: 48,
                borderRadius: 'lg',
                bgcolor: 'primary.softBg',
                color: 'primary.softColor',
                mb: 0.75,
              }}
            >
              <WorkflowIcon size={26} />
            </Box>
            <Typography level="title-lg">
              <T id="newWorkflow.empty" />
            </Typography>
            <Typography
              level="body-sm"
              sx={{ maxWidth: 320, '@container editor (max-width: 46rem)': { display: 'none' } }}
            >
              <T id="newWorkflow.hint" />
            </Typography>
            <Typography
              level="body-sm"
              sx={{
                maxWidth: 300,
                display: 'none',
                '@container editor (max-width: 46rem)': { display: 'block' },
                '@container board (max-height: 10rem)': { display: 'none' },
              }}
            >
              <T id="newWorkflow.mobileHint" />
            </Typography>
          </Stack>
        )}
      </Box>
    </>
  )
}
