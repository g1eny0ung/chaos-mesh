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
import { Box, Button, Input, Stack, ToggleButtonGroup, Typography } from '@mui/joy'
import { SearchIcon } from 'lucide-react'
import { memo, useId, useState } from 'react'
import { useIntl } from 'react-intl'

import { SpecLabel } from '@/components/FormField'
import { T } from '@/components/T'

import { iconByKind } from '@/lib/byKind'

import DraggableBareNode from './DraggableBareNode'
import KubernetesElements from './Kubernetes'
import NodeGrid from './NodeGrid'
import PhysicalNodesElements from './PhysicalNodes'
import type { ElementsProps } from './types'

function NodePalette({ onElementClick }: ElementsProps) {
  const intl = useIntl()
  const groupId = useId()
  const listId = useId()
  const [chaosSource, setChaosSource] = useState<'kubernetes' | 'hosts'>('kubernetes')
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()

  return (
    <Stack spacing={2} sx={{ height: '100%', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
      <Stack spacing={1}>
        <Typography component="h3" level="title-sm">
          <SpecLabel name="templateType">
            <T id="newWorkflow.functional" />
          </SpecLabel>
        </Typography>
        <NodeGrid>
          {['Serial', 'Parallel', 'Suspend', 'StatusCheck'].map((kind) => (
            <DraggableBareNode
              key={kind}
              kind={kind}
              title={intl.formatMessage({ id: 'newWorkflow.node.' + kind.charAt(0).toLowerCase() + kind.slice(1) })}
              startDecorator={iconByKind(kind)}
              onNodeClick={onElementClick}
            >
              {kind}
            </DraggableBareNode>
          ))}
        </NodeGrid>
      </Stack>
      <Stack spacing={1} sx={{ flex: '1 0 14rem', minHeight: 0 }}>
        <Typography component="h3" level="title-sm" id={groupId}>
          <SpecLabel name="templateType">
            <T id="newWorkflow.chaos" />
          </SpecLabel>
        </Typography>
        <ToggleButtonGroup
          aria-labelledby={groupId}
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
          <Button value="kubernetes" aria-controls={listId}>
            <T id="k8s.title" />
          </Button>
          <Button value="hosts" aria-controls={listId}>
            <T id="physic.title" />
          </Button>
        </ToggleButtonGroup>
        <search aria-label={intl.formatMessage({ id: 'newWorkflow.chaos' })}>
          <Input
            type="search"
            startDecorator={<SearchIcon />}
            size="sm"
            placeholder={intl.formatMessage({ id: 'newWorkflow.search' })}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{
              input: {
                'aria-label': intl.formatMessage({ id: 'newWorkflow.search' }),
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
          id={listId}
          sx={(theme) => ({
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            '--focus-outline-offset': `calc(-1 * ${theme.vars.focus.thickness})`,
          })}
        >
          {chaosSource === 'kubernetes' ? (
            <KubernetesElements query={query} onElementClick={onElementClick} />
          ) : (
            <PhysicalNodesElements query={query} onElementClick={onElementClick} />
          )}
        </Box>
      </Stack>
    </Stack>
  )
}

export default memo(NodePalette)
