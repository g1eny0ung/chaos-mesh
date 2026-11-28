/*
 * Copyright 2021 Chaos Mesh Authors.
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
import { Table as JoyTable, Typography as JoyTypography } from '@mui/joy'
import type { ColorPaletteProp } from '@mui/joy'

type TableProps = Omit<React.ComponentProps<typeof JoyTable>, 'size'> & {
  size?: 'small' | 'medium' | 'large' | 'sm' | 'md' | 'lg'
}

type TypographyProps = Omit<React.ComponentProps<typeof JoyTypography>, 'color' | 'variant'> & {
  variant?: 'body2' | 'subtitle2'
  color?: ColorPaletteProp | 'textSecondary'
  gutterBottom?: boolean
}

export const Table = ({ size, sx, children, ...props }: TableProps) => (
  <JoyTable
    {...props}
    borderAxis="none"
    size={size === 'small' ? 'sm' : size === 'medium' ? 'md' : size === 'large' ? 'lg' : size}
    sx={[
      {
        tableLayout: 'auto',
        '--TableCell-paddingX': 0,
        '& td': { verticalAlign: 'middle' },
        '& td:first-of-type': {
          pr: 1.5,
          color: 'text.tertiary',
          whiteSpace: 'nowrap',
        },
        '& td:last-of-type': {
          overflowWrap: 'anywhere',
        },
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    <colgroup>
      <col style={{ width: '7rem' }} />
      <col />
    </colgroup>
    {children}
  </JoyTable>
)

export const TableBody = (props: React.ComponentPropsWithoutRef<'tbody'>) => <tbody {...props} />
export const TableRow = (props: React.ComponentPropsWithoutRef<'tr'>) => <tr {...props} />
export const TableCell = (props: React.ComponentPropsWithoutRef<'td'>) => <td {...props} />

export const Typography = ({ variant, color, gutterBottom, sx, ...props }: TypographyProps) => (
  <JoyTypography
    {...props}
    level={variant === 'subtitle2' ? 'title-sm' : variant === 'body2' ? 'body-sm' : undefined}
    color={color === 'textSecondary' ? 'neutral' : color}
    sx={[
      {
        mb: gutterBottom ? 1 : undefined,
        overflowWrap: variant === 'body2' ? 'anywhere' : undefined,
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  />
)
