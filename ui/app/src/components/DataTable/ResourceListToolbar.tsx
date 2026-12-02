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
import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import { Box, IconButton, Input } from '@mui/joy'
import { type ReactNode, useRef } from 'react'
import { useIntl } from 'react-intl'

import i18n from '@/components/T'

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
        startDecorator={<SearchIcon sx={{ fontSize: 16 }} />}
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
              <ClearIcon sx={{ fontSize: 16 }} />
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

interface ResourceListToolbarProps extends NameFilterProps {
  children: ReactNode
  typeFilter?: ReactNode
}

export default function ResourceListToolbar({ children, typeFilter, query, onQueryChange }: ResourceListToolbarProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1,
        minHeight: 48,
        paddingInlineStart: selectionTableInset,
        paddingInlineEnd: 2,
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>{children}</Box>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, maxWidth: '100%' }}>
        <NameFilter query={query} onQueryChange={onQueryChange} />
        {typeFilter}
      </Box>
    </Box>
  )
}
