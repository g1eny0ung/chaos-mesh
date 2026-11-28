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
import { Box, Button } from '@mui/joy'
import type { ButtonProps } from '@mui/joy'
import { forwardRef } from 'react'

import { iconByKind } from '@/lib/byKind'

export type BareNodeProps = ButtonProps<'span'> & {
  kind: string
  name?: string
  truncateLabel?: boolean
}

export default forwardRef<HTMLSpanElement, BareNodeProps>(
  ({ kind, sx = [], children, name, truncateLabel, ...rest }, ref) => (
    <Button
      ref={ref}
      component="span"
      variant="outlined"
      color="neutral"
      size="sm"
      startDecorator={iconByKind(kind, 'inherit')}
      sx={[{ width: 200, '& svg': { fontSize: 16 } }, ...(Array.isArray(sx) ? sx : [sx])]}
      title={name}
      {...rest}
    >
      <Box
        component="span"
        sx={{
          flex: 1,
          minWidth: 0,
          ...(truncateLabel && {
            textAlign: 'start',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }),
        }}
      >
        {children}
      </Box>
    </Button>
  ),
)
