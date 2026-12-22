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
 */
import { Button, Stack, Typography } from '@mui/joy'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { T } from '@/components/T'

interface SectionProps {
  title: string
  icon: ReactNode
  action?: ReactNode
  children: ReactNode
}

export function FormSection({ title, icon, action, children }: SectionProps) {
  return (
    <Stack
      component="section"
      spacing={{ xs: 1, sm: 1.5 }}
      useFlexGap
      sx={{
        container: 'config / inline-size',
        py: { xs: 1.5, sm: 2 },
        borderTop: '1px solid',
        borderColor: 'divider',
        // Leave nested controls (e.g. expression selector rows) in their own layout.
        '@container config (min-width: 36rem)': {
          '& > .MuiFormControl-root': {
            display: 'grid',
            gridTemplateColumns: 'min(31%, 15rem) minmax(0, 1fr)',
            alignItems: 'start',
            columnGap: 2,
            '& > .MuiFormLabel-root': { m: 0, pt: 0.75, minWidth: 0 },
            '& > :not(.MuiFormLabel-root)': { gridColumn: 2, minWidth: 0 },
          },
        },
      }}
    >
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
      >
        <Typography level="title-sm" component="h3" startDecorator={icon}>
          <T id={title} />
        </Typography>
        {action}
      </Stack>
      {children}
    </Stack>
  )
}

export function SectionToggle({
  open,
  onClick,
  children,
}: {
  open: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="plain"
      size="sm"
      type="button"
      aria-expanded={open}
      onClick={onClick}
      endDecorator={open ? <ChevronUpIcon /> : <ChevronDownIcon />}
      sx={{ flexShrink: 0, maxWidth: '100%' }}
    >
      {children}
    </Button>
  )
}
