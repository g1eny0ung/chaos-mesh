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
import { Box, Button, type ButtonProps } from '@mui/joy'
import { useDrag } from 'react-dnd'

import { iconByKind } from '@/lib/byKind'

import { workflowNodeDragType } from '../data'

interface DraggableBareNodeProps extends Pick<ButtonProps<'span'>, 'children' | 'startDecorator' | 'title'> {
  kind: string
  act?: string
  onNodeClick: (kind: string, act?: string) => void
}

const DraggableBareNode = ({ kind, act, onNodeClick, children, ...rest }: DraggableBareNodeProps) => {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: workflowNodeDragType,
    item: {
      kind,
      act,
    },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }))

  return (
    <Button
      ref={(element) => {
        drag(element)
      }}
      component="span"
      variant="outlined"
      color="neutral"
      size="sm"
      startDecorator={iconByKind(kind)}
      onClick={() => onNodeClick(kind, act)}
      sx={{
        width: 200,
        cursor: isDragging ? 'grabbing' : 'grab',
        opacity: isDragging ? 0.55 : 1,
        bgcolor: 'background.surface',
      }}
      {...rest}
    >
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        {children}
      </Box>
    </Button>
  )
}

export default DraggableBareNode
