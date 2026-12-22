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
import { Box, Card, Divider, Typography } from '@mui/joy'
import { CircleDotIcon, CircleIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { SpecLabel } from '@/components/FormField'

const compact = '@container creation (max-width: 26rem)'

const cardGrid = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))',
  [compact]: { gap: 1, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
}

const cardSx = (active: boolean, minHeight: number) => ({
  cursor: 'pointer',
  width: '100%',
  minWidth: 0,
  minHeight,
  height: '100%',
  p: 1.5,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 1.5,
  font: 'inherit',
  textAlign: 'left',
  [compact]: { minHeight: 44, gap: 0.5, p: 0.75, '& svg': { fontSize: 18 } },
  ...(active && {
    color: 'primary.500',
    borderColor: 'primary.outlinedBorder',
    bgcolor: 'primary.softBg',
  }),
  '&:hover': {
    color: 'primary.500',
    borderColor: 'primary.outlinedBorder',
    bgcolor: 'primary.softHoverBg',
  },
})

const iconSx = (active: boolean) => ({
  display: 'grid',
  placeItems: 'center',
  flex: '0 0 auto',
  width: 36,
  height: 36,
  borderRadius: 'sm',
  color: active ? 'primary.softColor' : 'neutral.softColor',
  bgcolor: active ? 'primary.softHoverBg' : 'neutral.softBg',
  '& svg': {
    fontSize: 'xl',
  },
  [compact]: { width: 20, height: 20, '& svg': { fontSize: 16 } },
})

export function SelectionGrid({
  children,
  label,
  name,
  withDivider = false,
}: {
  children: ReactNode
  label?: string
  name?: string
  withDivider?: boolean
}) {
  return (
    <>
      {withDivider && <Divider sx={{ my: { xs: 1.5, sm: 2.5 } }} />}
      {label && (
        <Typography level="title-sm" component="h3" sx={{ mb: 1 }}>
          <SpecLabel name={name}>{label}</SpecLabel>
        </Typography>
      )}
      <Box role={label ? 'group' : undefined} aria-label={label} sx={cardGrid}>
        {children}
      </Box>
    </>
  )
}

export default function SelectionCard({
  label,
  title,
  selected,
  onSelect,
  icon,
}: {
  label: ReactNode
  title?: string
  selected: boolean
  onSelect: () => void
  icon?: ReactNode
}) {
  return (
    <Card
      component="button"
      type="button"
      title={title}
      aria-pressed={selected}
      variant="outlined"
      sx={cardSx(selected, icon ? 64 : 52)}
      onClick={selected ? undefined : onSelect}
    >
      {icon ? (
        <Box sx={iconSx(selected)}>{icon}</Box>
      ) : (
        <Box sx={{ display: 'grid', placeItems: 'center', flex: '0 0 auto', '--Icon-fontSize': '1.125rem' }}>
          {selected ? <CircleDotIcon /> : <CircleIcon />}
        </Box>
      )}
      <Typography level="title-sm" sx={{ overflowWrap: 'anywhere', [compact]: { fontSize: '0.8125rem' } }}>
        {label}
      </Typography>
    </Card>
  )
}
