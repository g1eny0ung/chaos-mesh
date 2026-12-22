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
import { Box, Typography } from '@mui/joy'
import type { ReactNode } from 'react'

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <Typography component="h1" level="h2" sx={{ fontSize: { xs: 'lg', sm: 'xl' }, overflowWrap: 'anywhere' }}>
      {children}
    </Typography>
  )
}

interface PageHeaderProps {
  icon: ReactNode
  title: ReactNode
  actions?: ReactNode
}

export default function PageHeader({ icon, title, actions }: PageHeaderProps) {
  return (
    <Box
      component="header"
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 3 } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, minWidth: 0 }}>
        <Box
          aria-hidden="true"
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: { xs: 32, sm: 36 },
            height: { xs: 32, sm: 36 },
            flexShrink: 0,
            borderRadius: 'md',
            bgcolor: 'primary.softBg',
            color: 'primary.softColor',
            '& > svg': { fontSize: 20 },
          }}
        >
          {icon}
        </Box>
        <PageTitle>{title}</PageTitle>
      </Box>
      {actions && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1,
            marginInlineStart: 'auto',
            '@media (max-width: 359px)': {
              '& .MuiButton-root': { px: 1 },
              '& .MuiButton-startDecorator': { display: 'none' },
            },
          }}
        >
          {actions}
        </Box>
      )}
    </Box>
  )
}
