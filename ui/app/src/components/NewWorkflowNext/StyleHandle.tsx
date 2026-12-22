/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { styled } from '@mui/joy/styles'
import { Handle } from '@xyflow/react'

const StyledHandle = styled(Handle)(({ theme }) => ({
  width: '10px !important',
  height: '10px !important',
  background: `${theme.vars.palette.background.surface} !important`,
  borderColor: `${theme.vars.palette.neutral.outlinedBorder} !important`,
  zIndex: 1,
  '&.connectable::after': { content: '""', position: 'absolute', inset: -7, borderRadius: '50%' },
  '&.connectable:hover': { background: `${theme.vars.palette.primary.solidBg} !important` },
  '&:not(.connectable)': { visibility: 'hidden' },
}))

export default StyledHandle
