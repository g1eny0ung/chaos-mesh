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
import { useComponentActions } from '@/zustand/component'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import { Button, Stack } from '@mui/joy'
import copy from 'copy-text-to-clipboard'
import fileDownload from 'js-file-download'
import type { MouseEvent } from 'react'

import { T } from '@/components/T'

interface YAMLActionsProps {
  getValue: () => string
  downloadName?: string
}

export default function YAMLActions({ getValue, downloadName }: YAMLActionsProps) {
  const { setAlert } = useComponentActions()

  async function copyYAML(event: MouseEvent<HTMLButtonElement>) {
    const target = event.currentTarget.parentElement ?? undefined
    let copied = false
    try {
      const value = getValue()
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(value)
        copied = true
      } else {
        copied = copy(value, { target })
      }
    } catch {
      copied = false
    }
    setAlert({ type: copied ? 'success' : 'error', message: <T id={copied ? 'common.copied' : 'common.copyFailed'} /> })
  }

  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      <Button
        type="button"
        size="sm"
        variant="soft"
        color="neutral"
        startDecorator={<ContentCopyOutlinedIcon sx={{ fontSize: 16 }} />}
        onClick={copyYAML}
      >
        <T id="common.copy" />
      </Button>
      {downloadName && (
        <Button
          type="button"
          size="sm"
          variant="soft"
          color="neutral"
          startDecorator={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
          onClick={() => fileDownload(getValue(), `${downloadName}.yaml`)}
        >
          <T id="common.download" />
        </Button>
      )}
    </Stack>
  )
}
