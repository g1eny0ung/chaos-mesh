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
import { Box, Typography } from '@mui/joy'
import { styled } from '@mui/joy/styles'
import { Handle, type NodeProps, Position } from '@xyflow/react'
import { memo } from 'react'
import { type IntlShape, useIntl } from 'react-intl'

import i18n from '@/components/T'

import { iconByKind } from '@/lib/byKind'

import { stepStates } from './data'
import { type CanvasNode, type StepInfo, isGroup } from './utils/layout'

const StyledHandle = styled(Handle)(({ theme }) => ({
  width: '10px !important',
  height: '10px !important',
  background: `${theme.vars.palette.background.surface} !important`,
  borderColor: `${theme.vars.palette.neutral.outlinedBorder} !important`,
  zIndex: 1,
  '&.connectable::after': { content: '""', position: 'absolute', inset: -7, borderRadius: '50%' },
  '&.connectable:hover': { background: `${theme.vars.palette.primary.solidBg} !important` },
  '&:not(.connectable)': { visibility: 'hidden' },
}))

export function StepStatus({ state }: { state: StepInfo['state'] }) {
  const intl = useIntl()
  if (!state) return null
  const { label, color, Icon } = stepStates[state]
  const title = i18n(label, intl)
  return (
    <Icon
      role="img"
      aria-label={title}
      color={`var(--joy-palette-${color}-${color === 'neutral' ? 400 : 500})`}
      size={18}
    >
      <title>{title}</title>
    </Icon>
  )
}

function stepSummary({ kind, action, deadline, duration, schedule }: StepInfo, intl: IntlShape) {
  const t = (id: string) => i18n(id, intl)
  if (isGroup(kind)) return [kind, t('newWorkflow.emptyGroup')]
  if (kind === 'Suspend') return [kind, deadline]

  const label = schedule ? (duration ? t('workflow.perRun') : schedule) : action || kind
  const limit = deadline && `${t('workflow.limit')} ${deadline}`
  return [label, [duration, limit].filter(Boolean).join(' · ')]
}

function FlowNode({ data, isConnectable, sourcePosition, targetPosition }: NodeProps<CanvasNode>) {
  const intl = useIntl()
  const { step, info, controls } = data
  if (!step || !info) return null
  const { kind, state, instance, schedule } = info
  const editable = !!controls
  const compact = sourcePosition === Position.Bottom
  const [label, timing] = stepSummary(info, intl)
  const description = [
    kind,
    label !== kind && label,
    timing,
    schedule !== label && schedule,
    state && i18n(stepStates[state].label, intl),
  ]
    .filter(Boolean)
    .join(' · ')
  const title = [instance ?? step.name, description].join('\n')
  return (
    <>
      <StyledHandle type="target" position={targetPosition!} isConnectable={isConnectable} />
      <Box
        component={editable ? 'div' : 'button'}
        className="workflow-step"
        title={title}
        aria-label={step.name}
        aria-description={description}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'center',
          gap: 0.25,
          height: '100%',
          width: '100%',
          px: compact ? 1 : 1.5,
          py: 0.25,
          textAlign: 'start',
          border: '1px solid',
          borderColor:
            state === 'Failed' ? 'danger.400' : state === 'Aborted' ? 'warning.400' : 'neutral.outlinedBorder',
          borderRadius: 'md',
          boxSizing: 'border-box',
          bgcolor: 'background.surface',
          boxShadow: 'xs',
          cursor: 'pointer',
          color: 'text.primary',
          '&:hover, &:focus-visible': { borderColor: 'primary.400', boxShadow: 'sm' },
          ...(editable && isGroup(kind) && { borderStyle: 'dashed' }),
        }}
      >
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, height: 22 }}>
          <Typography
            component="span"
            level="title-sm"
            noWrap
            sx={{ flex: 1, fontSize: compact ? 14 : 16, fontWeight: 600 }}
          >
            {step.name}
          </Typography>
          {controls ?? <StepStatus state={state} />}
        </Box>
        <Box
          component="span"
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            columnGap: compact ? 0.375 : 0.625,
            '& .MuiTypography-root': { fontSize: compact ? 12 : 13, lineHeight: '19px' },
            color: 'text.secondary',
            '& > svg': { fontSize: 15, mt: '2px' },
          }}
        >
          {iconByKind(step.kind)}
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 'inherit', minWidth: 0 }}>
            <Typography component="span" level="body-xs" noWrap>
              {label}
            </Typography>
            {timing && (
              <Typography component="span" level="body-xs" noWrap sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {timing}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
      <StyledHandle type="source" position={sourcePosition!} isConnectable={isConnectable} />
    </>
  )
}

const junctionStyle = {
  opacity: 0,
  pointerEvents: 'none' as const,
  minWidth: 0,
  minHeight: 0,
  width: 0,
  height: 0,
  border: 0,
  inset: '50%',
  transform: 'none',
}
export function Junction({ sourcePosition, targetPosition }: NodeProps<CanvasNode>) {
  return (
    <>
      <Handle type="target" position={targetPosition!} isConnectable={false} style={junctionStyle} />
      <Handle type="source" position={sourcePosition!} isConnectable={false} style={junctionStyle} />
    </>
  )
}
export default memo(FlowNode)
