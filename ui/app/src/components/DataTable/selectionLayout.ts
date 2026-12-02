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
export const selectionTableInset = '0.875rem'

export const selectionLabelGap = 1

export const selectionTableStyles = {
  '--TableCell-paddingX': selectionTableInset,
  '& > thead > tr > th:first-of-type': { width: `calc(${selectionTableInset} + 1rem)`, paddingInlineEnd: 0 },
  '& > tbody > tr > td:first-of-type': { paddingInlineEnd: 0 },
  '& > thead > tr > th:first-of-type + th, & > tbody > tr > td:first-of-type + :is(th, td)': {
    paddingInlineStart: selectionLabelGap,
  },
}
