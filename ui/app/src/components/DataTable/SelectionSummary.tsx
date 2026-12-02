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
 */
import { Box, Checkbox, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

import i18n, { T } from '@/components/T'

import { selectionLabelGap } from './selectionLayout'

interface SelectionSummaryProps {
  selectableCount: number
  selectedCount: number
  totalCount: number
  countMessages: { selected: string; total: string }
  onSelectAll: (checked: boolean) => void
}

export default function SelectionSummary({
  selectableCount,
  selectedCount,
  totalCount,
  countMessages,
  onSelectAll,
}: SelectionSummaryProps) {
  const intl = useIntl()
  const allSelected = selectableCount > 0 && selectedCount === selectableCount
  const indeterminate = selectedCount > 0 && !allSelected

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: selectionLabelGap }}>
      <Checkbox
        size="sm"
        slotProps={{
          input: { 'aria-label': i18n('common.selectAll', intl), 'aria-checked': indeterminate ? 'mixed' : undefined },
        }}
        checked={allSelected}
        indeterminate={indeterminate}
        disabled={selectableCount === 0}
        onChange={(event) => onSelectAll(event.target.checked)}
      />
      <Typography level="body-sm" color="neutral" aria-live="polite">
        {totalCount === 0 ? (
          i18n('table.noMatches', intl)
        ) : (
          <T
            id={selectedCount > 0 ? countMessages.selected : countMessages.total}
            values={{ count: selectedCount || totalCount }}
          />
        )}
      </Typography>
    </Box>
  )
}
