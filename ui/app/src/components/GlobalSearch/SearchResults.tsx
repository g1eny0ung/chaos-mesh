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
 *
 */
import { Box, Chip, Stack, Typography } from '@mui/joy'
import {
  ArchiveIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CornerDownLeftIcon,
  FlaskConicalIcon,
  type LucideIcon,
  WorkflowIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { T } from '@/components/T'

import type { ResourceResult } from './resources'

const icons = { experiment: FlaskConicalIcon, schedule: ClockIcon, workflow: WorkflowIcon }

export type SearchItem = {
  id: string
  title: string
  run: () => void
} & (
  | { icon: LucideIcon; current?: boolean; next?: boolean; result?: never }
  | { result: ResourceResult; icon?: never; current?: never; next?: never }
)

interface ResultProps {
  id: string
  label: ReactNode
  items: SearchItem[]
  index: number
  offset?: number
  onActivate: (id: string) => void
}

export default function SearchResults({ id, label, items, index, offset = 0, onActivate }: ResultProps) {
  const intl = useIntl()
  if (!items.length) return null
  const heading = `${id}-heading-${offset}`

  return (
    <Box role="group" aria-labelledby={heading}>
      <Typography id={heading} level="body-xs" sx={{ px: 1.5, py: 1, fontWeight: 'lg' }}>
        {label}
      </Typography>
      {items.map((item, i) => {
        const { result } = item
        const Icon = result ? icons[result.resource] : item.icon
        const selected = i + offset === index
        const description = result && [result.namespace, result.kind, result.uid].filter(Boolean).join(' · ')
        const category = result && intl.formatMessage({ id: `${result.resource}s.single` })
        return (
          <Stack
            key={item.id}
            id={`${id}-${offset + i}`}
            role="option"
            aria-selected={selected}
            direction="row"
            spacing={1.25}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => onActivate(item.id)}
            onClick={item.run}
            sx={{
              alignItems: 'center',
              px: 1.5,
              py: 1,
              minHeight: 44,
              borderRadius: 'sm',
              cursor: 'pointer',
              bgcolor: selected ? 'primary.softBg' : undefined,
              color: selected ? 'primary.softColor' : 'text.secondary',
              '& svg': { flexShrink: 0 },
            }}
          >
            <Icon size={18} aria-hidden />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography level="title-sm" noWrap title={item.title} color={selected ? 'primary' : 'neutral'}>
                {item.title}
              </Typography>
              {description && (
                <Typography level="body-xs" noWrap title={description}>
                  {description}
                </Typography>
              )}
            </Box>
            {result && (
              <Chip
                size="sm"
                variant="outlined"
                startDecorator={
                  result.archived && (
                    <ArchiveIcon size={14} aria-label={intl.formatMessage({ id: 'archives.single' })} />
                  )
                }
              >
                {result.archived && (
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    <T id="archives.single" /> ·{' '}
                  </Box>
                )}
                {category}
              </Chip>
            )}
            {item.current ? (
              <CheckIcon size={16} />
            ) : item.next ? (
              <ChevronRightIcon size={16} />
            ) : (
              selected && (
                <Box sx={{ display: { xs: 'none', sm: 'flex' } }}>
                  <CornerDownLeftIcon size={16} aria-hidden />
                </Box>
              )
            )}
          </Stack>
        )
      })}
    </Box>
  )
}
