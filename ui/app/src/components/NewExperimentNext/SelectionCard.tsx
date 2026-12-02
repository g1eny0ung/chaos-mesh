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
import RadioButtonCheckedOutlinedIcon from '@mui/icons-material/RadioButtonCheckedOutlined'
import RadioButtonUncheckedOutlinedIcon from '@mui/icons-material/RadioButtonUncheckedOutlined'
import { Box, Card, Divider, Typography } from '@mui/joy'
import type { ReactNode } from 'react'

const cardGrid = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))',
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
  color: active ? 'primary.softColor' : 'neutral.600',
  bgcolor: active ? 'primary.softHoverBg' : 'neutral.softBg',
  '& svg': {
    fontSize: 'xl2',
  },
})

export function SelectionGrid({
  children,
  label,
  withDivider = false,
}: {
  children: ReactNode
  label?: string
  withDivider?: boolean
}) {
  return (
    <>
      {withDivider && <Divider sx={{ mt: 4, mb: 3 }} />}
      <Box role={label ? 'group' : undefined} aria-label={label} sx={cardGrid}>
        {children}
      </Box>
    </>
  )
}

export default function SelectionCard({
  label,
  selected,
  onSelect,
  icon,
}: {
  label: ReactNode
  selected: boolean
  onSelect: () => void
  icon?: ReactNode
}) {
  return (
    <Card
      component="button"
      type="button"
      aria-pressed={selected}
      variant="outlined"
      sx={cardSx(selected, icon ? 64 : 52)}
      onClick={selected ? undefined : onSelect}
    >
      {icon ? (
        <Box sx={iconSx(selected)}>{icon}</Box>
      ) : (
        <Box sx={{ display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
          {selected ? <RadioButtonCheckedOutlinedIcon /> : <RadioButtonUncheckedOutlinedIcon />}
        </Box>
      )}
      <Typography level="title-sm">{label}</Typography>
    </Card>
  )
}
