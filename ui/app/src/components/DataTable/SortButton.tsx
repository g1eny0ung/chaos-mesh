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
import { Button } from '@mui/joy'
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'

interface SortButtonProps {
  order?: 'asc' | 'desc'
  disabled?: boolean
  onClick: () => void
  children: string
}

export default function SortButton({ order, disabled, onClick, children }: SortButtonProps) {
  return (
    <Button
      size="sm"
      color="neutral"
      variant="plain"
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={!!order}
      sx={{
        px: 1,
        fontSize: 'inherit',
        '&:first-of-type': { ml: -1 },
        '&:last-of-type': { mr: -1 },
        '&:focus-visible': { outlineOffset: -2 },
        '&[aria-pressed="false"]:not(:hover, :focus-visible) svg': { opacity: 0 },
      }}
      endDecorator={order === 'asc' ? <ArrowUpIcon /> : <ArrowDownIcon />}
    >
      {children}
    </Button>
  )
}
