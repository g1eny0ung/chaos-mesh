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
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import { useWorkflowStore } from '@/zustand/workflow'
import { Box, Button, Input, Stack, ToggleButtonGroup, Typography } from '@mui/joy'
import type { ReactFlowInstance } from '@xyflow/react'
import _ from 'lodash'
import { useRef, useState } from 'react'

import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'
import YAML from '@/components/YAML'

import FunctionalNodesElements from './Elements/FunctionalNodes'
import KubernetesElements from './Elements/Kubernetes'
import PhysicalNodesElements from './Elements/PhysicalNodes'
import SubmitWorkflow from './SubmitWorkflow'
import Whiteboard from './Whiteboard'
import type { WhiteboardActions } from './Whiteboard'
import { flowToWorkflow } from './utils/convert'
import { View } from './utils/layout'

export default function NewWorkflow() {
  const [openSubmitDialog, setOpenSubmitDialog] = useState(false)
  const [workflow, setWorkflow] = useState('')

  const [chaosSource, setChaosSource] = useState<'kubernetes' | 'hosts'>('kubernetes')
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()

  const { setAlert } = useComponentActions()
  const nodes = useWorkflowStore((state) => state.nodes)
  const { isLoading: isLoadingNamespaces } = useGetCommonChaosAvailableNamespaces({
    query: { staleTime: Stale.DAY },
  })

  const flowRef = useRef<ReactFlowInstance<any, any>>(null)
  const actionsRef = useRef<WhiteboardActions>(null)

  const handleClickElement = (kind: string, act?: string) => {
    const flow = flowRef.current
    if (!flow) return

    const canvasNodes = flow.getNodes()
    const bounds = flow.getNodesBounds(canvasNodes)
    const position = canvasNodes.length
      ? { x: bounds.x + bounds.width + View.PaddingX, y: bounds.y }
      : { x: 100, y: 100 }

    actionsRef.current?.initNode({ kind, act }, position)
  }

  const handleImportWorkflow = (workflow: string) => {
    actionsRef.current?.importWorkflow(workflow)
  }

  const onFinishWorkflow = () => {
    const flow = flowRef.current
    if (!flow) return

    const result = flowToWorkflow(flow.getNodes(), flow.getEdges(), nodes)
    if (typeof result !== 'string') {
      setAlert({
        type: 'error',
        message: <T id={`workflow.exportError.${result.error}`} values={{ names: result.names }} />,
      })
      return
    }

    setWorkflow(result)
    setOpenSubmitDialog(true)
  }

  return (
    <Box
      sx={{
        height: '100%',
        transformOrigin: '0 0',
        '@media (prefers-reduced-motion: no-preference)': { animation: 'workflow-content-in 300ms ease-out' },
        '@keyframes workflow-content-in': {
          from: { opacity: 0, transform: 'scale(0.9)' },
          to: { opacity: 1, transform: 'scale(1)' },
        },
      }}
    >
      <Stack spacing={1.5} sx={{ height: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography level="h3" component="h1">
              New Workflow
            </Typography>
            <Typography level="body-sm">Use flowchart to create a new workflow.</Typography>
          </Box>
          <Stack direction="row" spacing={1.5}>
            <YAML callback={handleImportWorkflow}>Import Workflow</YAML>
            {!_.isEmpty(nodes) && (
              <Button color="primary" size="sm" disabled={isLoadingNamespaces} onClick={onFinishWorkflow}>
                Submit Workflow
              </Button>
            )}
          </Stack>
        </Box>
        <PanelCard sx={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, gap: 0 }}>
          <Stack spacing={1.5} sx={{ width: 300, pr: 2, borderRight: '1px solid', borderColor: 'divider' }}>
            <Box>
              <Typography level="h4" component="h2">
                Elements
              </Typography>
              <Typography level="body-xs">Drag nodes onto the board or click to add them.</Typography>
            </Box>
            <Stack spacing={1}>
              <Typography component="h3" level="title-md" fontWeight="lg">
                Functional Nodes
              </Typography>
              <FunctionalNodesElements onElementClick={handleClickElement} />
            </Stack>
            <Stack spacing={1} sx={{ flex: 1, minHeight: 0 }}>
              <Typography component="h3" level="title-md" fontWeight="lg" id="workflow-chaos-nodes">
                Chaos Nodes
              </Typography>
              <ToggleButtonGroup
                aria-labelledby="workflow-chaos-nodes"
                size="sm"
                variant="outlined"
                buttonFlex="1 1 0"
                value={chaosSource}
                onChange={(_, value) => {
                  if (value !== null) setChaosSource(value)
                }}
                sx={{
                  '& > .MuiButton-root[aria-pressed="true"]': {
                    bgcolor: 'primary.softBg',
                    color: 'primary.softColor',
                  },
                }}
              >
                <Button value="kubernetes" aria-controls="workflow-chaos-node-list">
                  Kubernetes
                </Button>
                <Button value="hosts" aria-controls="workflow-chaos-node-list">
                  Hosts
                </Button>
              </ToggleButtonGroup>
              <search aria-label="Chaos Nodes">
                <Input
                  type="search"
                  size="sm"
                  placeholder="Search chaos nodes"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  slotProps={{
                    input: {
                      'aria-label': 'Search chaos nodes',
                      autoCapitalize: 'none',
                      autoComplete: 'off',
                      autoCorrect: 'off',
                      spellCheck: false,
                    },
                  }}
                />
              </search>
              <Box
                key={chaosSource}
                id="workflow-chaos-node-list"
                sx={(theme) => ({
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  '--focus-outline-offset': `calc(-1 * ${theme.vars.focus.thickness})`,
                })}
              >
                {chaosSource === 'kubernetes' ? (
                  <KubernetesElements query={query} onElementClick={handleClickElement} />
                ) : (
                  <PhysicalNodesElements query={query} onElementClick={handleClickElement} />
                )}
              </Box>
            </Stack>
          </Stack>
          <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0, px: 2 }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Typography level="h4" component="h2">
                Pipeline Board
              </Typography>
              <Button size="sm" variant="soft" color="neutral" onClick={() => flowRef.current?.fitView()}>
                <T id="workflow.fitView" />
              </Button>
            </Stack>
            <Box sx={{ flex: 1 }}>
              <Whiteboard flowRef={flowRef} actionsRef={actionsRef} />
            </Box>
          </Stack>
        </PanelCard>
      </Stack>
      {workflow && <SubmitWorkflow open={openSubmitDialog} setOpen={setOpenSubmitDialog} workflow={workflow} />}
    </Box>
  )
}
