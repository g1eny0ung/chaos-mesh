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
import { Button, Stack } from '@mui/joy'
import fileDownload from 'js-file-download'
import { CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react'
import { type MouseEvent, useEffect, useRef, useState } from 'react'

import { T } from '@/components/T'

import { copyText } from '@/lib/copyText'

interface YAMLActionsProps {
  getValue: () => string
  downloadName?: string
  compact?: boolean
}

export default function YAMLActions({ getValue, downloadName, compact }: YAMLActionsProps) {
  const [showCheck, setShowCheck] = useState(false)
  const timeout = useRef<number>(undefined)
  const variant = compact ? 'plain' : 'soft'

  useEffect(() => () => window.clearTimeout(timeout.current), [])

  async function copyYAML(event: MouseEvent<HTMLButtonElement>) {
    const target = event.currentTarget.parentElement ?? undefined
    const copied = await copyText(getValue(), { target, notifySuccess: !compact })
    if (!compact) return

    window.clearTimeout(timeout.current)
    setShowCheck(copied)
    if (copied) timeout.current = window.setTimeout(() => setShowCheck(false), 1800)
  }

  return (
    <Stack
      direction="row"
      spacing={compact ? 0 : 1}
      useFlexGap
      sx={{
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        ...(compact && { '& button': { px: 0.75, fontSize: '0.8125rem', '--Button-gap': '0.375rem' } }),
      }}
    >
      <Button
        type="button"
        size="sm"
        variant={variant}
        color={showCheck ? 'success' : 'neutral'}
        startDecorator={showCheck ? <CheckIcon /> : <CopyIcon />}
        onClick={copyYAML}
        aria-live="polite"
      >
        <T id={showCheck ? 'common.copied' : 'common.copy'} />
      </Button>
      {downloadName && (
        <Button
          type="button"
          size="sm"
          variant={variant}
          color="neutral"
          startDecorator={<DownloadIcon />}
          onClick={() => fileDownload(getValue(), `${downloadName}.yaml`)}
        >
          <T id="common.download" />
        </Button>
      )}
    </Stack>
  )
}
