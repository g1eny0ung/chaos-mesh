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
import { IconButton, Stack } from '@mui/joy'
import { BaseEdge, type EdgeProps, Position, useReactFlow } from '@xyflow/react'
import { PlusIcon, UnlinkIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import i18n from '@/components/T'

import type { CanvasEdge } from './utils/layout'

const size = 26

export default function AdjustableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  markerEnd,
  data,
  style,
  deletable,
}: EdgeProps<CanvasEdge>) {
  const intl = useIntl()
  const flow = useReactFlow()
  const vertical = sourcePosition === Position.Bottom
  const { turn, onInsert } = data ?? {}
  const [start, fromLane, end, toLane] = vertical
    ? [sourceY, sourceX, targetY, targetX]
    : [sourceX, sourceY, targetX, targetY]
  const along = vertical ? 'V' : 'H'
  const across = vertical ? 'H' : 'V'
  const middle = (start + end) / 2
  const bend = turn === 'split' ? start : turn === 'join' ? end : middle
  const startPoint = `M${sourceX},${sourceY}`
  // DOM measurements can differ by a fraction of a pixel at non-integer zoom.
  const path =
    Math.abs(fromLane - toLane) < 0.5
      ? `${startPoint}${along}${end}`
      : `${startPoint}${along}${bend}${across}${toLane}${along}${end}`
  const side = turn === 'split' ? toLane : turn === 'join' ? fromLane : (fromLane + toLane) / 2
  const x = vertical ? side : middle
  const y = vertical ? middle : side
  const width = deletable ? 2 * size + 2 : size
  const insert = i18n('newWorkflow.insert', intl)
  const unlink = i18n('newWorkflow.unlink', intl)
  return (
    <>
      <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} interactionWidth={onInsert ? 26 : 0} />
      {onInsert && (
        <foreignObject className="workflow-edge-actions" width={width} height={size} x={x - width / 2} y={y - size / 2}>
          <Stack
            direction="row"
            sx={{
              gap: '2px',
              '& button': {
                '--IconButton-size': size + 'px',
                bgcolor: 'background.surface',
                borderRadius: '50%',
                '& svg': { fontSize: 16 },
              },
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <IconButton
              size="sm"
              color="primary"
              variant="outlined"
              aria-label={insert}
              title={insert}
              onClick={onInsert}
            >
              <PlusIcon />
            </IconButton>
            {deletable && (
              <IconButton
                size="sm"
                color="danger"
                variant="outlined"
                aria-label={unlink}
                title={unlink}
                onClick={() => void flow.deleteElements({ edges: [{ id }] })}
              >
                <UnlinkIcon />
              </IconButton>
            )}
          </Stack>
        </foreignObject>
      )}
    </>
  )
}
