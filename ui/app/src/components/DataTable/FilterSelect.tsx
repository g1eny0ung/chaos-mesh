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
import { ListItemDecorator, Option, Select } from '@mui/joy'
import { FunnelIcon } from 'lucide-react'
import type { ReactNode } from 'react'

const iconSize = '1rem'
const iconGap = '0.5rem'
const iconInset = '0.375rem'

interface FilterSelectProps {
  label: string
  allLabel: string
  options: { value: string; label: string; icon: ReactNode }[]
  value: string
  onChange: (value: string) => void
  minWidth: number
}

export default function FilterSelect({ label, allLabel, options, value, onChange, minWidth }: FilterSelectProps) {
  const items = [{ value: 'all', label: allLabel, icon: <FunnelIcon /> }, ...options]
  return (
    <Select
      size="sm"
      variant="soft"
      color={value === 'all' ? 'neutral' : 'primary'}
      value={value}
      aria-label={label}
      startDecorator={items.find((item) => item.value === value)?.icon}
      onChange={(_, next) => onChange(next ?? 'all')}
      sx={{
        minWidth,
        maxWidth: '100%',
        paddingInlineStart: iconInset,
        '--Select-gap': iconGap,
      }}
      slotProps={{
        button: { sx: { display: 'block', textAlign: 'start', textOverflow: 'ellipsis' } },
        startDecorator: {
          'aria-hidden': true,
          sx: { color: 'inherit', '--Icon-margin': 0, '& svg': { fontSize: iconSize } },
        },
        listbox: {
          color: 'neutral',
          variant: 'outlined',
          sx: {
            // The option border is included in its content inset.
            '--ListItem-paddingLeft': `calc(${iconInset} - 1px)`,
            '--ListItemDecorator-size': `calc(${iconSize} + ${iconGap})`,
            '& .MuiListItemDecorator-root svg': { fontSize: iconSize },
          },
        },
      }}
    >
      {items.map(({ value, label, icon }) => (
        <Option key={value} value={value} label={label} color="neutral" variant="plain">
          <ListItemDecorator aria-hidden="true">{icon}</ListItemDecorator>
          {label}
        </Option>
      ))}
    </Select>
  )
}
