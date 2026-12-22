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
import { Stack, Typography } from '@mui/joy'
import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title: ReactNode
  children?: ReactNode
  icon?: ReactNode
  count?: number
}

export default function SectionHeader({ title, children, icon, count }: SectionHeaderProps) {
  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        minHeight: '2rem',
        flexShrink: 0,
        flexWrap: 'wrap',
      }}
    >
      <Typography
        component="h2"
        level="title-md"
        fontWeight="lg"
        startDecorator={icon}
        sx={{ '& svg': { fontSize: 18, color: 'text.secondary' } }}
      >
        {title}
      </Typography>
      {count !== undefined && (
        <Typography
          component="span"
          level="body-xs"
          sx={{
            mr: 'auto',
            px: 0.875,
            py: 0.25,
            borderRadius: 'xs',
            bgcolor: 'background.level1',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {count}
        </Typography>
      )}
      {children}
    </Stack>
  )
}
