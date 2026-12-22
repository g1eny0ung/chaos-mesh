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
import { Box } from '@mui/joy'
import {
  Background,
  ConnectionLineType,
  MiniMap,
  ReactFlow,
  type ReactFlowProps,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { type Ref, useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { useIntl } from 'react-intl'

import AdjustableEdge from './AdjustableEdge'
import FlowNode, { Junction } from './FlowNode'
import { fitOptions, flowLabels, manualFitOptions } from './data'
import { type CanvasEdge, type CanvasNode } from './utils/layout'

const nodeTypes = { flowNode: FlowNode, junction: Junction }
const edgeTypes = { workflow: AdjustableEdge }
const showActions = { opacity: 1, pointerEvents: 'all' } as const

interface CanvasProps extends ReactFlowProps<CanvasNode, CanvasEdge> {
  ref?: Ref<HTMLDivElement>
  fit?: number
  expanded?: boolean
}

export default function WorkflowCanvas({ fit, expanded, ref, nodes = [], ...props }: CanvasProps) {
  const intl = useIntl()
  const labels = useMemo(() => flowLabels(intl), [intl])
  const flow = useReactFlow()
  const initialized = useNodesInitialized()
  const width = useViewportStore((state) => state.width)
  const height = useViewportStore((state) => state.height)
  const wasExpanded = useRef(expanded)
  // Wait for the new canvas dimensions before animating an explicit panel toggle.
  const fitView = useEffectEvent(() => {
    const toggled = wasExpanded.current !== expanded
    wasExpanded.current = expanded
    void flow.fitView(toggled ? manualFitOptions() : fitOptions)
  })
  useEffect(() => {
    if (!initialized || !width || !height) return
    const frame = requestAnimationFrame(fitView)
    return () => cancelAnimationFrame(frame)
  }, [fit, initialized, width, height])
  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        '& .react-flow': {
          '--xy-background-pattern-dots-color-default': 'var(--joy-palette-neutral-300)',
          '--xy-edge-stroke-default': 'var(--joy-palette-neutral-400)',
          '--xy-edge-stroke-width-default': '1.5',
          '--xy-edge-stroke-selected-default': 'var(--joy-palette-primary-500)',
          '--xy-minimap-background-color-default': 'var(--joy-palette-background-surface)',
          '--xy-minimap-mask-background-color-default': 'var(--joy-palette-background-level1)',
        },
        '& .react-flow__node.selected .workflow-step': { borderColor: 'primary.500', boxShadow: 'sm' },
        '& .react-flow__node-junction': { pointerEvents: 'none !important' },
        '& .react-flow__minimap': {
          borderRadius: 'sm',
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
        },
        '& .workflow-edge-actions': { opacity: 0, pointerEvents: 'none' },
        '& .react-flow__edge:is(:focus-within,.selected) .workflow-edge-actions': showActions,
        '@media (hover: hover)': {
          '& .react-flow__edge:hover .workflow-edge-actions': showActions,
        },
      }}
    >
      <ReactFlow<CanvasNode, CanvasEdge>
        ref={ref}
        ariaLabelConfig={labels}
        minZoom={0.01}
        nodes={nodes}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionLineType={ConnectionLineType.Step}
        {...props}
      >
        <Background gap={20} size={1.2} />
        {width >= 640 && nodes.length > 3 && (
          <MiniMap
            position="bottom-left"
            pannable
            zoomable
            nodeColor={(node) => (node.type === 'junction' ? 'transparent' : 'var(--joy-palette-primary-400)')}
            style={{ width: 112, height: 64 }}
          />
        )}
      </ReactFlow>
    </Box>
  )
}
