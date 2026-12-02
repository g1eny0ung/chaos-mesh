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
import { Box, Tooltip } from '@mui/joy'
import { useEffect, useRef, useState } from 'react'

export default function EventText({ text, maxInlineSize }: { text: string; maxInlineSize?: string }) {
  const textRef = useRef<HTMLDivElement>(null)
  const [truncated, setTruncated] = useState(false)

  useEffect(() => {
    const label = textRef.current
    if (!label) return

    const observer = new ResizeObserver(() => setTruncated(label.scrollWidth > label.clientWidth))
    observer.observe(label)
    return () => observer.disconnect()
  }, [text])

  return (
    <Tooltip
      title={truncated ? <span aria-hidden>{text}</span> : ''}
      describeChild
      sx={{ maxWidth: 'min(28rem, 90vw)', overflowWrap: 'anywhere' }}
    >
      <Box
        ref={textRef}
        tabIndex={truncated ? 0 : undefined}
        sx={{
          maxInlineSize,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          '&:focus-visible': { outlineOffset: -2 },
        }}
      >
        {text}
      </Box>
    </Tooltip>
  )
}
