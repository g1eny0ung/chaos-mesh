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
import FilterAltIcon from '@mui/icons-material/FilterAlt'
import { ListItemDecorator, Option, Select } from '@mui/joy'
import { useIntl } from 'react-intl'

import { transByKind } from '@/lib/byKind'

import { ExperimentTypeIcon } from '.'

const iconSize = '1rem'
const iconGap = '0.5rem'
const iconInset = '0.375rem'

interface ExperimentTypeFilterProps {
  label: string
  allTypesLabel: string
  kinds: string[]
  value: string
  onChange: (value: string | null) => void
}

export default function ExperimentTypeFilter({
  label,
  allTypesLabel,
  kinds,
  value,
  onChange,
}: ExperimentTypeFilterProps) {
  const intl = useIntl()

  return (
    <Select
      size="sm"
      variant="soft"
      color="neutral"
      value={value}
      aria-label={label}
      startDecorator={value === 'all' ? <FilterAltIcon /> : <ExperimentTypeIcon kind={value} />}
      onChange={(_, value) => onChange(value)}
      sx={{ minWidth: 160, paddingInlineStart: iconInset, '--Select-gap': iconGap }}
      slotProps={{
        startDecorator: { 'aria-hidden': true, sx: { '--Icon-margin': 0, '& svg': { fontSize: iconSize } } },
        listbox: {
          sx: {
            // The option border is included in its content inset.
            '--ListItem-paddingLeft': `calc(${iconInset} - 1px)`,
            '--ListItemDecorator-size': `calc(${iconSize} + ${iconGap})`,
            '& .MuiListItemDecorator-root svg': { fontSize: iconSize },
          },
        },
      }}
    >
      <Option value="all" label={allTypesLabel}>
        <ListItemDecorator aria-hidden="true">
          <FilterAltIcon />
        </ListItemDecorator>
        {allTypesLabel}
      </Option>
      {kinds.map((kind) => {
        const label = transByKind(kind, intl)

        return (
          <Option key={kind} value={kind} label={label}>
            <ListItemDecorator aria-hidden="true">
              <ExperimentTypeIcon kind={kind} />
            </ListItemDecorator>
            {label}
          </Option>
        )
      })}
    </Select>
  )
}
