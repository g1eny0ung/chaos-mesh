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
 */
import type {
  CoreEvent,
  CoreNode,
  CoreWorkflowDetail,
  V1alpha1Template,
  V1alpha1WorkflowSpec,
} from '@/openapi/index.schemas'
import { Box, Button, IconButton, Stack } from '@mui/joy'
import { ReactFlowProvider, useReactFlow } from '@xyflow/react'
import { Maximize2Icon, Minimize2Icon, ScanIcon, WorkflowIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import WorkflowCanvas from '@/components/NewWorkflowNext/WorkflowCanvas'
import { manualFitOptions } from '@/components/NewWorkflowNext/data'
import {
  type StepInfo,
  type StepState,
  type WorkflowStep,
  stepPath,
  useWorkflowLayout,
  workflowSteps,
} from '@/components/NewWorkflowNext/utils/layout'
import { wideDetail } from '@/components/ResourceDetailContent'
import SectionHeader from '@/components/ResourceDetailContent/SectionHeader'
import i18n, { T } from '@/components/T'

import { workflowExperiment } from '@/lib/experimentCatalog'

import ExecutionSummary from './ExecutionSummary'
import NodeDialog from './NodeDialog'

function templateName(node: { template?: string; name?: string }) {
  return node.template || node.name?.replace(/-[^-]+$/, '')
}

interface Execution {
  node?: CoreNode
  state: StepState
}

function runtimeInstances(steps: ReturnType<typeof workflowSteps>['steps'], runtimeNodes?: CoreNode[]) {
  const instances = new Map<string, Execution>()
  const entry = runtimeNodes?.find((node) => templateName(node) === steps[0]?.name)
  if (!entry) return instances

  const byName = new Map(runtimeNodes?.map((node) => [node.name, node]))
  for (const { id, parentId, index, name } of steps) {
    const parent = parentId ? instances.get(parentId) : undefined
    const { serial, parallel, conditional_branches } = parent?.node ?? {}
    const branch = conditional_branches?.[index]
    if (parent?.state === 'Skipped' || (branch?.evaluation_result === 'False' && templateName(branch) === name)) {
      instances.set(id, { state: 'Skipped' })
      continue
    }
    const reference = serial?.[index] ?? parallel?.[index] ?? branch
    const child = reference?.name && templateName(reference) === name ? byName.get(reference.name) : undefined
    const node = parentId ? child : entry
    instances.set(id, { node, state: node?.state ?? 'Pending' })
  }
  return instances
}

function stepInfo(step: WorkflowStep, template?: V1alpha1Template, execution?: Execution): StepInfo {
  const { kind, spec } = workflowExperiment(template ?? {})
  return {
    kind: kind || step.kind,
    action: spec?.action,
    deadline: template?.deadline,
    duration: template?.statusCheck?.duration ?? spec?.duration,
    schedule: template?.schedule?.schedule,
    state: execution?.state,
    instance: execution?.node?.name,
  }
}

interface WorkflowTopologyProps {
  workflow: CoreWorkflowDetail
  events?: CoreEvent[]
  expanded: boolean
  onToggle: () => void
}

export default function WorkflowTopology(props: WorkflowTopologyProps) {
  return (
    <ReactFlowProvider>
      <Topology {...props} />
    </ReactFlowProvider>
  )
}

function Topology({ workflow, events, expanded, onToggle }: WorkflowTopologyProps) {
  const spec = workflow.kube_object?.spec as V1alpha1WorkflowSpec | undefined
  const runtimeNodes = workflow.topology?.nodes
  const intl = useIntl()
  const flow = useReactFlow()
  const [selection, setSelection] = useState<{ path: WorkflowStep[]; step: WorkflowStep }>()
  const { steps, templates } = useMemo(() => workflowSteps(spec ?? {}), [spec])
  const graph = useWorkflowLayout(steps)
  const instances = useMemo(() => runtimeInstances(steps, runtimeNodes), [steps, runtimeNodes])
  const nodes = useMemo(
    () =>
      graph.nodes.map((node) => {
        const { step } = node.data
        if (!step) return node
        return { ...node, data: { step, info: stepInfo(step, templates.get(step.name), instances.get(step.id)) } }
      }),
    [graph, instances, templates],
  )
  const edges = useMemo(
    () =>
      !instances.size
        ? graph.edges
        : graph.edges.map((edge) => {
            if (!edge.data) return edge
            const { after, before, turn } = edge.data
            const ready = turn === 'join' ? instances.get(after)?.state === 'Succeed' : instances.get(before)?.node
            return ready ? edge : { ...edge, style: { strokeDasharray: '4 4' } }
          }),
    [graph, instances],
  )
  const states = nodes.flatMap(({ data }) => (data.info?.state ? [data.info.state] : []))
  const failed = nodes.find(({ data }) => data.info?.state === 'Failed')?.data.step
  const selected = selection && templates.get(selection.step.name)
  const showStep = (step: WorkflowStep) => setSelection({ path: stepPath(step, graph.byId), step })
  const toggleLabel = i18n(expanded ? 'workflow.showSidebar' : 'workflow.hideSidebar', intl)

  return (
    <>
      <ExecutionSummary
        status={workflow.status}
        startedAt={workflow.created_at}
        endedAt={workflow.end_time}
        states={states}
        failure={
          failed && {
            name: failed.name,
            reason: instances.get(failed.id)?.node?.reason,
            onLocate: () => {
              void flow.fitView({ ...manualFitOptions(), nodes: [{ id: failed.id }] })
              showStep(failed)
            },
          }
        }
      />
      <Stack
        sx={{ gap: 1.5, height: 'clamp(26rem, 64dvh, 36rem)', [wideDetail]: { flex: '1 0 20rem', height: 'auto' } }}
      >
        <SectionHeader icon={<WorkflowIcon />} title={<T id="workflow.topology" />}>
          <Stack direction="row" sx={{ gap: 0.5 }}>
            <Button
              size="sm"
              variant="plain"
              color="neutral"
              startDecorator={<ScanIcon />}
              disabled={!nodes.length}
              onClick={() => flow.fitView(manualFitOptions())}
            >
              <T id="workflow.fitView" />
            </Button>
            <IconButton
              size="sm"
              color="neutral"
              variant="plain"
              aria-label={toggleLabel}
              aria-expanded={!expanded}
              title={toggleLabel}
              onClick={onToggle}
              sx={{ display: 'none', [wideDetail]: { display: 'inline-flex' } }}
            >
              {expanded ? <Minimize2Icon /> : <Maximize2Icon />}
            </IconButton>
          </Stack>
        </SectionHeader>
        <Box sx={{ flex: 1, minHeight: 0 }}>
          {nodes.length > 0 && (
            <WorkflowCanvas
              expanded={expanded}
              nodes={nodes}
              edges={edges}
              nodesDraggable={false}
              nodesConnectable={false}
              nodesFocusable={false}
              edgesFocusable={false}
              elementsSelectable={false}
              deleteKeyCode={null}
              onNodeClick={(_, node) => {
                const { step } = node.data
                if (step) showStep(step)
              }}
            />
          )}
        </Box>
      </Stack>
      {selection && selected && (
        <NodeDialog
          template={selected}
          path={selection.path}
          active={selection.step.id}
          {...instances.get(selection.step.id)}
          events={events}
          onSelect={(step) => setSelection({ ...selection, step })}
          onClose={() => setSelection(undefined)}
        />
      )}
    </>
  )
}
