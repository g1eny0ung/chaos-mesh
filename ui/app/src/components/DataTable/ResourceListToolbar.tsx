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
import { Box, IconButton, Input } from '@mui/joy'
import { SearchIcon, XIcon } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { useIntl } from 'react-intl'

import { type Resource, type Status, statusInfo } from '@/components/StatusLabel/status'
import i18n from '@/components/T'

import { iconByKind } from '@/lib/byKind'

import FilterSelect from './FilterSelect'
import { selectionTableInset } from './selectionLayout'

interface NameFilterProps {
  query: string
  onQueryChange: (query: string) => void
}

function NameFilter({ query, onQueryChange }: NameFilterProps) {
  const intl = useIntl()
  const input = useRef<HTMLInputElement>(null)
  const label = i18n('table.filterByName', intl)

  return (
    <Box component="search" aria-label={label} sx={{ width: { xs: '9.5rem', sm: '12rem' }, maxWidth: '100%' }}>
      <Input
        size="sm"
        type="search"
        placeholder={label}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        startDecorator={<SearchIcon />}
        endDecorator={
          query && (
            <IconButton
              size="sm"
              variant="plain"
              color="neutral"
              aria-label={i18n('table.clearNameFilter', intl)}
              onClick={() => {
                onQueryChange('')
                input.current?.focus()
              }}
            >
              <XIcon size={16} />
            </IconButton>
          )
        }
        slotProps={{
          input: {
            ref: input,
            'aria-label': label,
            autoComplete: 'off',
            autoCorrect: 'off',
            autoCapitalize: 'none',
            spellCheck: false,
            sx: { '&::-webkit-search-cancel-button': { display: 'none' } },
          },
        }}
      />
    </Box>
  )
}

interface ResourceFilter {
  resource: Resource
  value: string
  onChange: (value: string) => void
}

interface ResourceListToolbarProps extends NameFilterProps {
  children: ReactNode
  extraFilter?: ReactNode
  typeFilter?: ResourceFilter & { kinds: string[] }
  statusFilter?: ResourceFilter & { statuses: Status[] }
}

export default function ResourceListToolbar({
  children,
  extraFilter,
  typeFilter,
  statusFilter,
  query,
  onQueryChange,
}: ResourceListToolbarProps) {
  const intl = useIntl()
  const twoFilters = [extraFilter, typeFilter, statusFilter].filter(Boolean).length > 1

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1,
        flexShrink: 0,
        minHeight: 48,
        containerType: 'inline-size',
        paddingInline: selectionTableInset,
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>{children}</Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
          maxWidth: '100%',
          '@container (max-width: 36rem)': {
            width: '100%',
            '& > search': {
              width: '100%',
              flex: twoFilters ? '1 0 100%' : '1 1 0',
              minWidth: 0,
            },
            '& > .MuiSelect-root': { flex: '1 1 0', minWidth: 0, '--Select-gap': '0.25rem', paddingInlineEnd: 0.75 },
          },
          '@container (max-width: 19.25rem)': {
            '& > search': { flexBasis: '100%' },
            '& .MuiSelect-startDecorator': { display: twoFilters ? 'none' : undefined },
          },
        }}
      >
        <NameFilter query={query} onQueryChange={onQueryChange} />
        {extraFilter}
        {typeFilter && (
          <FilterSelect
            label={i18n(`${typeFilter.resource}.typeFilter`, intl)}
            allLabel={i18n('table.allTypes', intl)}
            minWidth={160}
            value={typeFilter.value}
            onChange={typeFilter.onChange}
            options={typeFilter.kinds.map((kind) => ({
              value: kind,
              label: kind,
              icon: iconByKind(kind),
            }))}
          />
        )}
        {statusFilter && (
          <FilterSelect
            label={i18n('table.filterByStatus', intl)}
            allLabel={i18n('table.allStatuses', intl)}
            minWidth={140}
            value={statusFilter.value}
            onChange={statusFilter.onChange}
            options={statusFilter.statuses.map((value) => {
              const { Icon, id } = statusInfo(value, statusFilter.resource === 'schedules')
              return { value, label: i18n(id, intl), icon: <Icon /> }
            })}
          />
        )}
      </Box>
    </Box>
  )
}
