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
import { Box, Button, Divider, IconButton, Stack, Typography } from '@mui/joy'
import { useReactFlow, useViewport } from '@xyflow/react'
import { MinusIcon, PlusIcon, Redo2Icon, ScanIcon, Undo2Icon } from 'lucide-react'
import { useIntl } from 'react-intl'

import i18n, { T } from '@/components/T'

import { manualFitOptions } from './data'
import type { useWorkflowHistory } from './useWorkflowHistory'

interface BoardToolbarProps {
  history: ReturnType<typeof useWorkflowHistory>
  addButton: React.ReactNode
  count: number
}

export default function BoardToolbar({ history, addButton, count }: BoardToolbarProps) {
  const { undo, redo, canUndo, canRedo } = history
  const intl = useIntl()
  const { zoom } = useViewport()
  const flow = useReactFlow()
  const label = (id: string) => ({ 'aria-label': i18n(id, intl), title: i18n(id, intl) })
  const empty = !count
  return (
    <Stack
      direction="row"
      useFlexGap
      sx={{
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 0.5,
        px: 1.5,
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
        '@container board (max-width: 24rem)': { px: 0.75 },
        '@container board (max-width: 22rem)': {
          '& > button': { px: 0.75, '& .MuiButton-startDecorator': { display: 'none' } },
        },
      }}
    >
      {addButton}
      <Typography
        level="title-sm"
        component="h2"
        sx={{
          '@container editor (max-width: 46rem)': { display: 'none' },
          '@container board (max-width: 27rem)': { display: 'none' },
        }}
      >
        <T id="newWorkflow.board" />
        {count > 0 && (
          <Typography level="body-xs" sx={{ ml: 1 }}>
            <T id="newWorkflow.count" values={{ count }} />
          </Typography>
        )}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          ml: 'auto',
          alignItems: 'center',
          '--IconButton-size': '30px',
          '& svg': { fontSize: 18 },
          '@container board (max-width: 22rem)': { '--IconButton-size': '27px' },
        }}
      >
        <IconButton
          size="sm"
          variant="plain"
          color="neutral"
          disabled={!canUndo}
          {...label('newWorkflow.undo')}
          onClick={undo}
        >
          <Undo2Icon />
        </IconButton>
        <IconButton
          size="sm"
          variant="plain"
          color="neutral"
          disabled={!canRedo}
          {...label('newWorkflow.redo')}
          onClick={redo}
        >
          <Redo2Icon />
        </IconButton>
        <Divider orientation="vertical" sx={{ mx: 0.75, my: 0.75 }} />
        <IconButton
          size="sm"
          variant="plain"
          color="neutral"
          disabled={empty || zoom <= 0.01}
          {...label('newWorkflow.zoomOut')}
          onClick={() => flow.zoomOut()}
        >
          <MinusIcon />
        </IconButton>
        <Button
          size="sm"
          variant="plain"
          color="neutral"
          disabled={empty}
          {...label('newWorkflow.actualSize')}
          sx={{
            minWidth: 48,
            px: 0.25,
            fontSize: 'xs',
            fontVariantNumeric: 'tabular-nums',
            '@container board (max-width: 21rem)': { display: 'none' },
          }}
          onClick={() => flow.zoomTo(1)}
        >
          {Math.round(zoom * 100)}%
        </Button>
        <IconButton
          size="sm"
          variant="plain"
          color="neutral"
          disabled={empty || zoom >= 2}
          {...label('newWorkflow.zoomIn')}
          onClick={() => flow.zoomIn()}
        >
          <PlusIcon />
        </IconButton>
        <IconButton
          size="sm"
          variant="plain"
          color="neutral"
          disabled={empty}
          {...label('workflow.fitView')}
          onClick={() => flow.fitView(manualFitOptions())}
        >
          <ScanIcon />
        </IconButton>
      </Box>
    </Stack>
  )
}
