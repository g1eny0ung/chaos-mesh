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
import { Tooltip } from '@mui/joy'
import type { TooltipProps } from '@mui/joy'
import { getBezierPath } from '@xyflow/react'
import type { Edge, EdgeProps } from '@xyflow/react'

const foreignObjectSize = 24

type AdjustableEdgeType = Edge<
  {
    tooltipProps: Omit<TooltipProps, 'children'>
  },
  'adjustableEdge'
>

export default function SuspendEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<AdjustableEdgeType>) {
  const [edgePath, edgeCenterX, edgeCenterY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })
  return (
    <>
      <path id={id} className="react-flow__edge-path" d={edgePath} markerEnd={markerEnd} />
      <foreignObject
        width={foreignObjectSize}
        height={foreignObjectSize}
        x={edgeCenterX - foreignObjectSize / 2}
        y={edgeCenterY - foreignObjectSize / 2}
      >
        {data && (
          <Tooltip arrow placement="top" variant="soft" size="sm" {...data.tooltipProps}>
            <div style={{ width: '100%', height: '100%' }} />
          </Tooltip>
        )}
      </foreignObject>
    </>
  )
}
