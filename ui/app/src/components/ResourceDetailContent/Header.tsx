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
import { Avatar, Stack, Typography } from '@mui/joy'
import type { ReactNode } from 'react'

import StatusLabel from '@/components/StatusLabel'

import { iconByKind } from '@/lib/byKind'

interface ResourceDetailHeaderProps {
  kind: string
  title: string
  status?: string
  children?: ReactNode
}

export default function ResourceDetailHeader({ kind, title, status, children }: ResourceDetailHeaderProps) {
  return (
    <Stack
      component="header"
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 2 }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Avatar variant="soft" color="primary" sx={{ '--Avatar-size': '36px', borderRadius: 'md' }}>
          {iconByKind(kind, 'small')}
        </Avatar>
        <Typography component="h1" level="h4" sx={{ overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        {status && <StatusLabel status={status} />}
      </Stack>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0, gap: 1 }}>
        {children}
      </Stack>
    </Stack>
  )
}
