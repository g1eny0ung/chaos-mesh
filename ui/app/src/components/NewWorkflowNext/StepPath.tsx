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
import { Button, Stack, Typography } from '@mui/joy'
import { ChevronRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import i18n from '@/components/T'

import { iconByKind } from '@/lib/byKind'

import type { WorkflowStep } from './utils/layout'

function revealStep(button: HTMLButtonElement | null) {
  button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

interface StepPathProps {
  path: WorkflowStep[]
  active: string
  disabled?: boolean
  compact?: boolean
  onSelect: (step: WorkflowStep) => void
}

export default function StepPath({ path, active, disabled, compact, onSelect }: StepPathProps) {
  const intl = useIntl()
  if (path.length < 2) return null
  return (
    <Stack
      component="nav"
      aria-label={i18n('workflow.path', intl)}
      direction="row"
      sx={
        compact
          ? { mx: -0.5, overflowX: 'auto', flexShrink: 0, scrollbarWidth: 'thin' }
          : { flexWrap: 'wrap', rowGap: 0.5 }
      }
    >
      {path.map((step, index) => {
        const { id, name, kind } = step
        const current = active === id
        return (
          <Stack
            key={id}
            direction="row"
            sx={{ alignItems: 'center', maxWidth: compact ? 'min(70%, 14rem)' : '100%', flexShrink: compact ? 0 : 1 }}
          >
            {index > 0 && (
              <ChevronRightIcon
                size={compact ? 12 : 14}
                color="var(--joy-palette-text-tertiary)"
                style={{ flexShrink: 0 }}
              />
            )}
            <Button
              ref={compact && current ? revealStep : undefined}
              disabled={disabled}
              size="sm"
              variant={current && !compact ? 'soft' : 'plain'}
              color={current && !compact ? 'primary' : 'neutral'}
              aria-current={current ? 'step' : undefined}
              aria-description={kind}
              onClick={() => onSelect(step)}
              title={kind ? `${name} · ${kind}` : name}
              sx={{
                minHeight: 28,
                minWidth: 0,
                fontWeight: 500,
                ...(compact && {
                  px: 0.5,
                  '&:focus-visible': { outlineOffset: -2 },
                  color: current ? 'text.primary' : 'text.tertiary',
                  '&:hover': { bgcolor: 'transparent', color: 'primary.plainColor', textDecoration: 'underline' },
                  '@media (pointer: coarse)': { minHeight: 40 },
                }),
              }}
              startDecorator={!compact && kind && iconByKind(kind)}
            >
              <Typography
                component="span"
                level="body-sm"
                noWrap
                sx={{ color: 'inherit', fontSize: compact ? 'xs' : '0.8125rem' }}
              >
                {name}
              </Typography>
            </Button>
          </Stack>
        )
      })}
    </Stack>
  )
}
