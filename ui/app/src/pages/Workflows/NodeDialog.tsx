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
import type { CoreEvent, CoreNode, V1alpha1Template } from '@/openapi/index.schemas'
import {
  Box,
  Chip,
  Skeleton,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  type TabsProps,
  dialogContentClasses,
  dialogTitleClasses,
  modalCloseClasses,
} from '@mui/joy'
import * as yaml from 'js-yaml'
import { Suspense, lazy, useMemo, useRef, useState } from 'react'

import AppDialog from '@/components/AppDialog'
import StepPath from '@/components/NewWorkflowNext/StepPath'
import { stepStates } from '@/components/NewWorkflowNext/data'
import type { StepState, WorkflowStep } from '@/components/NewWorkflowNext/utils/layout'
import NodeConfiguration from '@/components/ObjectConfiguration/Node'
import SectionHeader from '@/components/ResourceDetailContent/SectionHeader'
import { T } from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'
import YAMLActions from '@/components/YAMLEditor/Actions'

import NodeExecution from './NodeExecution'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

interface NodeDialogProps {
  template: V1alpha1Template
  path: WorkflowStep[]
  active: string
  node?: CoreNode
  state?: StepState
  events?: CoreEvent[]
  onSelect: (step: WorkflowStep) => void
  onClose: () => void
}

export default function NodeDialog({
  template,
  path,
  active,
  node,
  state,
  events,
  onSelect,
  onClose,
}: NodeDialogProps) {
  const status = state && stepStates[state]
  const [tab, setTab] = useState<TabsProps['value']>('result')
  const nodeEditor = useRef<YAMLEditorHandle>(null)
  const nodeYAML = useMemo(() => yaml.dump(template), [template])
  return (
    <AppDialog
      open
      title={
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', minWidth: 0, gap: 1 }}>
          <Box
            component="span"
            title={template.name}
            sx={{
              overflowWrap: 'anywhere',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {template.name}
          </Box>
          {status && (
            <Chip size="sm" color={status.color} startDecorator={<status.Icon size={14} />} sx={{ flexShrink: 0 }}>
              <T id={status.label} />
            </Chip>
          )}
        </Box>
      }
      onClose={onClose}
      modalDialogProps={{
        sx: {
          width: 720,
          bgcolor: 'background.surface',
          '--ModalClose-inset': { xs: '6px', sm: '14px' },
          [`& .${modalCloseClasses.root}`]: { width: 44, height: 44 },
          [`& .${dialogTitleClasses.root}`]: {
            pl: { xs: 2, sm: 3 },
            pr: { xs: 7, sm: 8 },
            pt: { xs: 2, sm: 3 },
            pb: path.length > 1 ? 0.5 : 2,
          },
          [`& .${dialogContentClasses.root}`]: { px: { xs: 2, sm: 3 }, pb: { xs: 2, sm: 3 } },
          // Keep navigation in place while the selected panel grows downwards.
          '--node-dialog-top': node ? 'max(16px, 50dvh - 18rem)' : 'max(16px, 50dvh - 12rem)',
          top: 'var(--node-dialog-top)',
          transform: 'translateX(-50%)',
          maxHeight: 'min(43rem, 100dvh - var(--node-dialog-top) - 16px)',
        },
      }}
    >
      <Stack sx={{ gap: 1, minHeight: 0 }}>
        <StepPath
          compact
          path={path}
          active={active}
          onSelect={(step) => {
            if (step.id !== active) setTab('result')
            onSelect(step)
          }}
        />
        <Tabs
          key={active}
          value={tab === 'result' && !node ? 'config' : tab}
          onChange={(_, value) => setTab(value)}
          size="sm"
          sx={{
            bgcolor: 'transparent',
            minHeight: 0,
            '& [role="tabpanel"]': {
              p: 0,
              pt: { xs: 2, sm: 3 },
              overflowY: 'auto',
              scrollbarWidth: 'thin',
              '& dd': { fontVariantNumeric: 'tabular-nums' },
            },
          }}
        >
          <TabList
            aria-label={template.name}
            sx={{
              flexShrink: 0,
              overflowX: 'auto',
              mx: -0.75,
              gap: { xs: 1, sm: 2 },
              '& [role="tab"]': {
                minHeight: 44,
                minWidth: 44,
                flexShrink: 0,
                px: 0.75,
                '&:focus-visible': { outlineOffset: -2, borderRadius: 'xs' },
                color: 'text.secondary',
                '&:hover': { color: 'text.primary', bgcolor: 'transparent' },
                '&[aria-selected="true"]': { bgcolor: 'transparent', color: 'primary.plainColor', fontWeight: 'md' },
              },
            }}
          >
            {node && (
              <Tab value="result" indicatorInset>
                <T id="workflowNodeResult.title" />
              </Tab>
            )}
            <Tab value="config" indicatorInset>
              <T id="workflowNodeResult.configuration" />
            </Tab>
            <Tab value="yaml" indicatorInset>
              YAML
            </Tab>
          </TabList>
          {node && (
            <TabPanel value="result">
              <NodeExecution node={node} events={events} />
            </TabPanel>
          )}
          <TabPanel value="config">
            <NodeConfiguration template={template} />
          </TabPanel>
          <TabPanel value="yaml" keepMounted>
            <Stack spacing={1}>
              <SectionHeader title={<T id="common.definition" />}>
                <YAMLActions getValue={() => nodeEditor.current?.getValue() ?? nodeYAML} />
              </SectionHeader>
              <Suspense fallback={<Skeleton variant="rectangular" height={112} />}>
                <YAMLEditor ref={nodeEditor} data={nodeYAML} compact wrapLines />
              </Suspense>
            </Stack>
          </TabPanel>
        </Tabs>
      </Stack>
    </AppDialog>
  )
}
