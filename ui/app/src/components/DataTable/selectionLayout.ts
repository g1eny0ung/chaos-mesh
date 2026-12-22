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
import { sidebarRailMediaQuery } from '@/components/Layout/breakpoints'

export const selectionTableInset = 'clamp(0.75rem, 3vw, 0.875rem)'

export const selectionLabelGap = 1

export const resourceListPlaceholder = {
  position: 'relative',
  minHeight: 160,
  [sidebarRailMediaQuery]: { minHeight: 360 },
}

export const resourceListCard = { ...resourceListPlaceholder, flexShrink: 0, p: 0, gap: 0, overflow: 'hidden' }

export const resourceListScroll = { maxHeight: 'max(12rem, calc(100dvh - 210px))' }

export const selectionTableStyles = {
  '--Table-headerUnderlineThickness': '1px',
  '& tbody :is(th, td)': { py: { xs: 1, sm: 1.5 }, verticalAlign: 'middle' },
  // Leave room for the next column instead of sizing the name column to a full UID.
  '& tbody .MuiTypography-body-xs[title]': { maxWidth: 'calc(100vw - 12rem)' },
  '--TableCell-paddingX': selectionTableInset,
  '& > thead > tr > th:first-of-type': { width: `calc(${selectionTableInset} + 1rem)`, paddingInlineEnd: 0 },
  '& > tbody > tr > td:first-of-type': { paddingInlineEnd: 0 },
  '& > thead > tr > th:first-of-type + th, & > tbody > tr > td:first-of-type + :is(th, td)': {
    paddingInlineStart: selectionLabelGap,
  },
}
