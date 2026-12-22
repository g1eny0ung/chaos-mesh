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
 *
 */
import { Box, Stack } from '@mui/joy'
import { type ReactNode, useState } from 'react'

import { SectionToggle } from '@/components/FormField/FormSection'
import { T } from '@/components/T'

export default function MoreOptions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <Stack spacing={1.5}>
      <Box sx={{ textAlign: 'right' }}>
        <SectionToggle open={open} onClick={() => setOpen(!open)}>
          <T id="common.moreOptions" />
        </SectionToggle>
      </Box>
      {open && children}
    </Stack>
  )
}
