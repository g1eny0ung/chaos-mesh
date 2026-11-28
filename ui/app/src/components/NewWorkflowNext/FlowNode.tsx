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
import { Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import { memo } from 'react'

import BareNode from './BareNode'
import type { BareNodeProps } from './BareNode'
import StyledHandle from './StyleHandle'
import { View } from './utils/layout'

type FlowNodeData = BareNodeProps & { finished?: boolean; index?: number; name: string } & Record<string, unknown>
type FlowNodeType = Node<FlowNodeData, 'flowNode'>
export type FlowNodeProps = NodeProps<FlowNodeType>

function FlowNode({ data, isConnectable }: FlowNodeProps) {
  const { finished: _finished, index: _index, ...rest } = data

  return (
    <>
      <StyledHandle type="target" position={Position.Left} isConnectable={isConnectable} />
      <BareNode {...rest} truncateLabel sx={{ height: View.NodeHeight }} />
      <StyledHandle type="source" position={Position.Right} isConnectable={isConnectable} />
    </>
  )
}

export default memo(FlowNode)
