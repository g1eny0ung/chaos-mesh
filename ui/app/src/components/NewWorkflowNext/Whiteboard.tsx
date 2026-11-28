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
import { useComponentActions } from '@/zustand/component'
import { useWorkflowActions, useWorkflowStore } from '@/zustand/workflow'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/Delete'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import { Drawer, Dropdown, IconButton, ListItemDecorator, Menu, MenuButton, MenuItem } from '@mui/joy'
import { Background, MarkerType, MiniMap, ReactFlow, addEdge, useEdgesState, useNodesState } from '@xyflow/react'
import type { Connection, Edge, Node, ReactFlowInstance, XYPosition } from '@xyflow/react'
import _ from 'lodash'
import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { DropTargetMonitor } from 'react-dnd'
import { useDrop } from 'react-dnd'
import { useIntl } from 'react-intl'
import { v4 as uuidv4 } from 'uuid'

import AutoForm from '@/components/AutoForm'
import i18n, { T } from '@/components/T'

import { concatKindAction } from '@/lib/utils'

import { Belong } from '../AutoForm/data'
import AdjustableEdge from './AdjustableEdge'
import { ElementDragData } from './Elements/types'
import FlowNode from './FlowNode'
import GroupNode, { ResizableHandleClassName } from './GroupNode'
import { dndAccept } from './data'
import { SpecialTemplateType, workflowToFlow } from './utils/convert'

const commonMarkerEnd = {
  type: MarkerType.ArrowClosed,
  width: 18,
  height: 18,
}

export type DropItem = ElementDragData
type Identifier = DropItem

interface ControlProps {
  id: uuid
  onDelete: (id: uuid) => void
}

interface NodeControlProps extends ControlProps {
  onCopy: (id: uuid) => void
}

const NodeControl = ({ id, onDelete, onCopy }: NodeControlProps) => {
  const menuButtonId = `workflow-node-actions-${id}`
  const intl = useIntl()
  const { setConfirm } = useComponentActions()

  const onCopyClick = (e: React.SyntheticEvent) => {
    e.stopPropagation()
    onCopy(id)
  }

  const onDeleteClick = (e: React.SyntheticEvent) => {
    e.stopPropagation()
    setConfirm({
      title: `${i18n('common.delete', intl)} node ${id}`,
      description: <T id="common.deleteDesc" />,
      handle: () => onDelete(id),
    })
  }

  return (
    <Dropdown>
      <MenuButton
        slots={{ root: IconButton }}
        className="nodrag"
        slotProps={{
          root: {
            size: 'sm',
            variant: 'plain',
            id: menuButtonId,
            'aria-label': i18n('common.moreOptions', intl),
            onClick: (e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation(),
            sx: {
              '--IconButton-size': '24px',
              '& svg': { fontSize: 16 },
              '&[aria-expanded="true"]': { bgcolor: 'neutral.plainHoverBg' },
            },
          },
        }}
      >
        <MoreVertIcon />
      </MenuButton>
      <Menu
        size="sm"
        placement="bottom-end"
        aria-labelledby={menuButtonId}
        onClick={(e) => e.stopPropagation()}
        sx={{
          borderRadius: 'md',
          minWidth: 112,
          '--ListItemDecorator-size': '24px',
          '& .MuiListItemDecorator-root svg': { fontSize: 16 },
        }}
      >
        <MenuItem onClick={onCopyClick}>
          <ListItemDecorator>
            <ContentCopyIcon />
          </ListItemDecorator>
          <T id="common.copy" />
        </MenuItem>
        <MenuItem color="danger" onClick={onDeleteClick}>
          <ListItemDecorator>
            <DeleteIcon />
          </ListItemDecorator>
          <T id="common.delete" />
        </MenuItem>
      </Menu>
    </Dropdown>
  )
}

const EdgeControl = ({ id, onDelete }: ControlProps) => {
  const intl = useIntl()
  const { setConfirm } = useComponentActions()

  const onEdgeDelete = () => {
    setConfirm({
      title: `Delete edge ${id}`,
      description: <T id="common.deleteDesc" />,
      handle: () => onDelete(id),
    })
  }

  return (
    <IconButton
      size="sm"
      variant="plain"
      color="danger"
      onClick={onEdgeDelete}
      title={i18n('common.delete', intl)}
      aria-label={i18n('common.delete', intl)}
    >
      <DeleteIcon sx={{ fontSize: 16 }} />
    </IconButton>
  )
}

export interface WhiteboardActions {
  initNode: (item: DropItem, position: XYPosition) => void
  importWorkflow: (workflow: string) => void
}

interface WhiteboardProps {
  flowRef: React.RefObject<ReactFlowInstance<any, any> | null>
  actionsRef: React.Ref<WhiteboardActions>
}

type WorkflowNode = Node<any>
type WorkflowEdge = Edge<any>

export default function Whiteboard({ flowRef, actionsRef }: WhiteboardProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([])
  const pendingFitNodeId = useRef<string | null>(null)

  useEffect(() => {
    const flow = flowRef.current
    if (
      !flow ||
      pendingFitNodeId.current === null ||
      nodes[0]?.id !== pendingFitNodeId.current ||
      nodes.some(({ measured }) => !measured?.width || !measured?.height)
    ) {
      return
    }

    pendingFitNodeId.current = null
    void flow.fitView({ minZoom: 0, maxZoom: 1 })
  }, [flowRef, nodes])

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) => {
        const id = uuidv4()

        return addEdge(
          {
            ...connection,
            type: 'adjustableEdge',
            data: {
              id,
              tooltipProps: {
                title: <EdgeControl id={id} onDelete={deleteEdge} />,
              },
            },
            markerEnd: commonMarkerEnd,
          },
          eds,
        )
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setEdges],
  )
  const nodeTypes = useMemo(() => ({ flowNode: FlowNode, groupNode: GroupNode }), [])
  const edgeTypes = useMemo(() => ({ adjustableEdge: AdjustableEdge }), [])

  const nodesInStore = useWorkflowStore((state) => state.nodes)
  const { importNodes, removeWorkflowNode, updateWorkflowNode } = useWorkflowActions()

  const [openDrawer, setOpenDrawer] = useState(false)
  const [identifier, setIdentifier] = useState<Identifier | null>(null)
  const formInitialValues = useRef<Record<string, any> | undefined>(undefined)
  const cleanup = () => {
    setOpenDrawer(false)
    setIdentifier(null)
    formInitialValues.current = undefined
  }
  const closeDrawer = () => {
    const id = identifier!.id!
    const node = nodes.find((n) => n.id === id)!

    // Remove empty node.
    if (!node.data.finished) {
      setNodes(nodes.filter((node) => node.id !== id))
    }

    cleanup()
  }

  const initNode = (item: DropItem, position: XYPosition, parentId?: uuid) => {
    const id = uuidv4()
    const node: WorkflowNode = {
      id,
      position,
      data: {
        finished: false,
      },
      ...(parentId && {
        parentId,
        extent: 'parent',
      }),
    }

    if (item.kind === SpecialTemplateType.Serial || item.kind === SpecialTemplateType.Parallel) {
      node.type = 'groupNode'
      node.data = {
        name: _.truncate(`${item.kind}-${id}`),
        type: item.kind,
        onDrop: dropNode,
      }
      node.zIndex = -1 // Make edges visible on the top of the group node.
    } else {
      node.type = 'flowNode'
      node.data = {
        kind: item.kind,
        children: concatKindAction(item.kind, item.act),
      }
    }

    setNodes((oldNodes) => [...oldNodes, node])

    setIdentifier({ id, ...item })
    setOpenDrawer(true)
  }

  const editNode = (e: React.MouseEvent, { id, data }: WorkflowNode) => {
    // Prevent editing nodes when resizing.
    //
    // See `GroupNode.tsx` for more details.
    if (
      (e.target as HTMLDivElement).className === 're-resizable' ||
      (e.target as HTMLDivElement).className === ResizableHandleClassName
    ) {
      return
    }

    const workflowNode = nodesInStore[data.name]

    formInitialValues.current = workflowNode

    setIdentifier({
      id,
      kind: workflowNode.kind,
      act: workflowNode.action,
    })
    setOpenDrawer(true)
  }

  const addNodeControl = (id: uuid, type: WorkflowNode['type']) => {
    const control = <NodeControl id={id} onDelete={deleteNode} onCopy={copyNode} />
    return type === 'groupNode' ? { nodeControl: control } : { endDecorator: control }
  }

  const updateNode = (values: Record<string, any>) => {
    const { id, ...rest } = values

    setNodes((oldNodes) =>
      oldNodes.map((node) => {
        if (node.id === id) {
          return {
            ...node,
            data: {
              ...node.data,
              finished: true,
              name: values.name,
              ...(node.type === 'flowNode' && {
                children: values.name,
              }),
              ...addNodeControl(id, node.type),
            },
          }
        }

        return node
      }),
    )
    updateWorkflowNode(rest)

    cleanup()
  }

  const copyNode = (id: uuid) => {
    setNodes((oldNodes) => {
      function genNewChildrenNodes(id: uuid, results: WorkflowNode[], parent?: uuid) {
        const node = oldNodes.find((n) => n.id === id)!
        const newID = uuidv4()

        results.push({
          ...node,
          id: newID,
          ...(!parent && {
            position: { x: node.position.x, y: node.position.y + (node.measured?.height ?? node.height ?? 0) + 100 },
          }),
          selected: false, // Reset selection.
          data: {
            ...node.data,
            ...addNodeControl(newID, node.type),
          },
          ...(parent && {
            parentId: parent,
            extent: 'parent',
          }),
        })

        // Copy all children nodes.
        if (node.type === 'groupNode') {
          oldNodes
            .filter((node) => node.parentId === id)
            .forEach((node) => genNewChildrenNodes(node.id, results, newID))
        }
      }

      const newNodes: WorkflowNode[] = []
      genNewChildrenNodes(id, newNodes)

      return [...oldNodes, ...newNodes]
    })
  }

  const deleteNode = (id: uuid) => {
    setNodes((oldNodes) => {
      function findDeletedNodes(id: uuid, results: WorkflowNode[]) {
        const node = oldNodes.find((n) => n.id === id)!

        results.push(node)

        if (node.type === 'groupNode') {
          oldNodes.filter((n) => n.parentId === id).forEach((n) => findDeletedNodes(n.id, results))
        }
      }

      const deletedNodes: WorkflowNode[] = []
      findDeletedNodes(id, deletedNodes)
      const restNodes = _.differenceBy(oldNodes, deletedNodes, 'id')
      const templates = deletedNodes.map((n) => n.data.name)

      // Remove templates if they are not used by other nodes.
      templates.forEach((template) => {
        if (!restNodes.some((n) => n.data.name === template)) {
          removeWorkflowNode(template)
        }
      })

      return restNodes
    })
  }

  const dropNode = (item: DropItem, monitor: DropTargetMonitor, parentId?: uuid) => {
    if (monitor.didDrop()) return

    const flow = flowRef.current
    const clientPosition = monitor.getSourceClientOffset()
    if (!flow || !clientPosition) return

    const position = flow.screenToFlowPosition(clientPosition)
    if (parentId) {
      const parentPosition = flow.getInternalNode(parentId)?.internals.positionAbsolute
      if (!parentPosition) return

      position.x -= parentPosition.x
      position.y -= parentPosition.y
    }

    initNode(item, position, parentId)
  }

  const [, drop] = useDrop(() => ({
    accept: dndAccept,
    drop: dropNode,
  }))

  const deleteEdge = (id: uuid) => {
    setEdges((oldEdges) => oldEdges.filter((edge) => edge.data.id !== id))
  }

  const importWorkflow = (workflow: string) => {
    const { store, nodes, edges } = workflowToFlow(workflow)

    importNodes(store)
    pendingFitNodeId.current = nodes[0]?.id ?? null
    setNodes(
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          finished: true,
          ...(node.type === 'groupNode' && { onDrop: dropNode }),
          ...addNodeControl(node.id, node.type),
        },
      })),
    )
    setEdges(
      edges.map((edge) => ({
        ...edge,
        type: 'adjustableEdge',
        data: { id: edge.id, tooltipProps: { title: <EdgeControl id={edge.id} onDelete={deleteEdge} /> } },
        markerEnd: commonMarkerEnd,
      })),
    )
  }

  useImperativeHandle(actionsRef, () => ({ initNode, importWorkflow }))

  const updateNodeDraggable = (id: uuid, draggable: boolean) => {
    setNodes((nodes) =>
      nodes.map((node) => {
        if (node.id === id) {
          return {
            ...node,
            draggable,
          }
        }

        return node
      }),
    )
  }

  const onNodeMouseMove = (e: React.MouseEvent, { id }: WorkflowNode) => {
    // Resume dragging nodes after resizing.
    //
    // See `GroupNode.tsx` for more details.
    if ((e.target as HTMLDivElement).className === ResizableHandleClassName) {
      updateNodeDraggable(id, false)
    } else {
      updateNodeDraggable(id, true)
    }
  }

  return (
    <>
      <ReactFlow
        ref={(element) => {
          drop(element)
        }}
        id="workflows-whiteboard"
        minZoom={0.01}
        onInit={(flow) => {
          flowRef.current = flow
        }}
        nodes={nodes}
        onNodesChange={onNodesChange}
        onNodeClick={editNode}
        edges={edges}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeMouseMove={onNodeMouseMove}
      >
        <Background />
        <MiniMap position="bottom-left" />
      </ReactFlow>
      <Drawer
        anchor="right"
        open={openDrawer}
        onClose={closeDrawer}
        sx={{ '--Drawer-horizontalSize': '768px' }}
        slotProps={{ content: { 'aria-label': 'Workflow node settings', sx: { p: 2, pr: { sm: 8 } } } }}
      >
        {identifier && (
          <AutoForm
            {...identifier}
            belong={Belong.Workflow}
            formikProps={{ initialValues: formInitialValues.current, onSubmit: updateNode }}
          />
        )}
      </Drawer>
    </>
  )
}
