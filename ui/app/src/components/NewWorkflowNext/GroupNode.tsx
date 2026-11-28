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
import { Box, Sheet, Stack, Typography } from '@mui/joy'
import { Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import { Resizable } from 're-resizable'
import type { Ref } from 'react'
import { DropTargetMonitor, useDrop } from 'react-dnd'

import { iconByKind } from '@/lib/byKind'

import StyledHandle from './StyleHandle'
import type { DropItem } from './Whiteboard'
import { dndAccept } from './data'
import { View } from './utils/layout'

export const ResizableHandleClassName = 're-resizable-handle'
const handleClasses = {
  top: ResizableHandleClassName,
  right: ResizableHandleClassName,
  bottom: ResizableHandleClassName,
  left: ResizableHandleClassName,
  topRight: ResizableHandleClassName,
  bottomRight: ResizableHandleClassName,
  bottomLeft: ResizableHandleClassName,
  topLeft: ResizableHandleClassName,
}

interface GroupNodeData {
  [key: string]: unknown
  name: React.ReactNode
  type: string
  childrenNum?: number
  width?: number
  height?: number
  onDrop?: (item: DropItem, monitor: DropTargetMonitor, parentId: uuid) => void
  label?: React.ReactNode
  nodeControl?: React.ReactNode
}

type GroupNodeType = Node<GroupNodeData, 'groupNode'>

type GroupProps = NodeProps<GroupNodeType>

export function GroupNodeFrame({
  id,
  data,
  isConnectable,
  dropRef,
  isOverCurrent,
}: GroupProps & { dropRef?: Ref<HTMLDivElement>; isOverCurrent?: boolean }) {
  const {
    name,
    type,
    childrenNum = 2,
    width = type === 'Serial'
      ? View.NodeWidth * childrenNum + View.PaddingX * (childrenNum + 1)
      : View.NodeWidth + View.PaddingX * childrenNum,
    height = type === 'Parallel'
      ? View.NodeHeight * childrenNum + View.PaddingY * (childrenNum + 1)
      : View.NodeHeight + View.PaddingY * childrenNum,
    nodeControl,
  } = data

  const body = (
    <>
      <StyledHandle type="target" position={Position.Left} isConnectable={isConnectable} />
      <Sheet
        variant="outlined"
        sx={{
          width: '100%',
          height: '100%',
          p: 0,
          borderRadius: 'sm',
          '&:hover': { cursor: 'pointer' },
          ...(isOverCurrent && { bgcolor: 'primary.softBg', borderColor: 'primary.outlinedBorder' }),
        }}
      />
      <StyledHandle type="source" position={Position.Right} isConnectable={isConnectable} />
    </>
  )

  return (
    <Box id={`group-node-${id}`} ref={dropRef}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: View.GroupNodeHeaderHeight,
          boxSizing: 'border-box',
          pb: 1,
          color: 'text.secondary',
          fontSize: 18,
        }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          {iconByKind(type, 'inherit')}
          <Typography level="title-md" component="div">
            {data.label ?? name}
          </Typography>
        </Stack>
        {nodeControl}
      </Box>
      {dropRef ? (
        <Resizable className="re-resizable" handleClasses={handleClasses} defaultSize={{ width, height }}>
          {body}
        </Resizable>
      ) : (
        <Box sx={{ position: 'relative', width, height }}>{body}</Box>
      )}
    </Box>
  )
}

export default function GroupNode(props: GroupProps) {
  const { data, id } = props
  const [{ isOverCurrent }, drop] = useDrop(
    () => ({
      accept: dndAccept,
      drop: (item: DropItem, monitor: DropTargetMonitor) => data.onDrop?.(item, monitor, id),
      collect: (monitor) => ({
        isOverCurrent: monitor.isOver({ shallow: true }),
      }),
    }),
    [data.onDrop, id],
  )

  return (
    <GroupNodeFrame
      {...props}
      isOverCurrent={isOverCurrent}
      dropRef={(element) => {
        drop(element)
      }}
    />
  )
}
