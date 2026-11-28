/*
 * Copyright 2021 Chaos Mesh Authors.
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
import type { CoreNode, V1alpha1WorkflowSpec } from '@/openapi/index.schemas'
import { Box, Button, Stack, Typography } from '@mui/joy'
import { Background, MarkerType, MiniMap, ReactFlow } from '@xyflow/react'
import type { FitViewOptions, ReactFlowInstance } from '@xyflow/react'
import { useMemo, useRef } from 'react'
import { useIntl } from 'react-intl'

import FlowNode from '@/components/NewWorkflowNext/FlowNode'
import { GroupNodeFrame } from '@/components/NewWorkflowNext/GroupNode'
import { layoutWorkflow } from '@/components/NewWorkflowNext/utils/layout'
import type { WorkflowGraphNode } from '@/components/NewWorkflowNext/utils/layout'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'

const nodeTypes = { flowNode: FlowNode, groupNode: GroupNodeFrame }
const edgeOptions = { markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 } }
const fitOptions: FitViewOptions = { minZoom: 0, maxZoom: 1, padding: { x: '16px', top: '12px', bottom: '92px' } }

const states = {
  Running: { label: 'status.running', color: 'primary.500' },
  Succeed: { label: 'status.finished', color: 'success.500' },
  Failed: { label: 'status.failed', color: 'danger.500' },
} as const

function templateName(node: { template?: string; name?: string }) {
  return node.template || node.name?.replace(/-[^-]+$/, '')
}

function childReferences(node?: CoreNode) {
  return node?.serial ?? node?.parallel ?? node?.conditional_branches ?? []
}

interface WorkflowTopologyProps {
  spec?: V1alpha1WorkflowSpec
  runtimeNodes?: CoreNode[]
  onSelect: (template: string) => void
}

export default function WorkflowTopology({ runtimeNodes, spec, onSelect }: WorkflowTopologyProps) {
  const intl = useIntl()
  const flow = useRef<ReactFlowInstance<WorkflowGraphNode> | null>(null)
  const graph = useMemo(() => layoutWorkflow(spec ?? {}), [spec])

  const nodes = useMemo(() => {
    const byName = new Map(runtimeNodes?.map((node) => [node.name, node]))
    const entry = runtimeNodes?.find((node) => templateName(node) === graph.nodes[0]?.data.name)
    const instances = new Map<string, CoreNode>()
    return graph.nodes.map((node) => {
      const { name, index } = node.data
      const reference = node.parentId ? childReferences(instances.get(node.parentId))[index] : undefined
      const child = reference?.name && templateName(reference) === name ? byName.get(reference.name) : undefined
      const instance = node.parentId ? child : entry
      if (instance) instances.set(node.id, instance)
      const state = instance?.state && states[instance.state]
      const title = [instance?.name ?? name, state && intl.formatMessage({ id: state.label })]
        .filter(Boolean)
        .join(' · ')
      const status = state && (
        <Box
          component="span"
          aria-label={intl.formatMessage({ id: state.label })}
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: state.color, flexShrink: 0 }}
        />
      )
      const label = (
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {name}
          </Box>
          {status}
        </Box>
      )
      const presentation =
        node.type === 'groupNode'
          ? {
              label: (
                <Box
                  component="button"
                  title={title}
                  sx={{ all: 'unset', cursor: 'pointer', '&:focus-visible': { outline: 'auto' } }}
                >
                  {label}
                </Box>
              ),
            }
          : { component: 'button', title, children: label }
      return { ...node, connectable: false, data: { ...node.data, ...presentation } }
    })
  }, [graph, runtimeNodes, intl])

  return (
    <PanelCard sx={{ height: 450 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Typography level="title-md">
          <T id="workflow.topology" />
        </Typography>
        <Button
          size="sm"
          variant="soft"
          color="neutral"
          disabled={!nodes.length}
          onClick={() => flow.current?.fitView(fitOptions)}
        >
          <T id="workflow.fitView" />
        </Button>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {nodes.length > 0 && (
          <ReactFlow<WorkflowGraphNode>
            nodes={nodes}
            edges={graph.edges}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={edgeOptions}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            deleteKeyCode={null}
            onNodeClick={(_, node) => onSelect(node.data.name)}
            onInit={(instance) => {
              flow.current = instance
            }}
            minZoom={0.01}
            fitView
            fitViewOptions={fitOptions}
          >
            <Background />
            <MiniMap position="bottom-left" style={{ width: 112, height: 64 }} />
          </ReactFlow>
        )}
      </Box>
    </PanelCard>
  )
}
