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
import { useComponentActions } from '@/zustand/component'
import { Button } from '@mui/joy'
import chunk from 'lodash/chunk'
import { ArchiveIcon } from 'lucide-react'

import { T } from '@/components/T'

import type useRowSelection from './useRowSelection'

interface BatchArchiveButtonProps {
  title: string
  selection: ReturnType<typeof useRowSelection>
  archive: (request: { params: { uids: string } }) => Promise<unknown>
  refetch: () => Promise<unknown>
}

export default function BatchArchiveButton({ title, selection, archive, refetch }: BatchArchiveButtonProps) {
  const { setAlert, setConfirm } = useComponentActions()
  if (!selection.selectedUids.length) return null

  const archiveSelected = async () => {
    try {
      // Both batch APIs accept up to 100 UIDs per request.
      for (const batch of chunk(selection.selectedUids, 100)) {
        await archive({ params: { uids: batch.join(',') } })
        selection.remove(batch)
      }
      setAlert({ type: 'success', message: <T id="confirm.success.archive" /> })
    } catch {
      // The API client reports the error. Let ConfirmDialog close to avoid retrying a stale selection.
    } finally {
      await refetch()
    }
  }

  return (
    <Button
      size="sm"
      variant="plain"
      color="neutral"
      startDecorator={<ArchiveIcon />}
      onClick={() => setConfirm({ title, description: <T id="common.archiveDesc" />, handle: archiveSelected })}
    >
      <T id="archives.single" />
    </Button>
  )
}
