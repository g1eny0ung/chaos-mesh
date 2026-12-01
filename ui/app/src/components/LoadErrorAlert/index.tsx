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
import { isPermissionDenied } from '@/api/queryUtils'
import { Alert, type AlertProps, Button } from '@mui/joy'
import type { ReactNode } from 'react'

import { T } from '@/components/T'

export default function LoadErrorAlert({
  error,
  message,
  onRetry,
  retrying,
  sx,
}: {
  error: unknown
  message: ReactNode
  onRetry: () => void
  retrying: boolean
  sx?: AlertProps['sx']
}) {
  return (
    <Alert
      role="alert"
      color="danger"
      variant="soft"
      sx={sx}
      endDecorator={
        <Button type="button" size="sm" color="danger" variant="soft" disabled={retrying} onClick={onRetry}>
          <T id="common.retry" />
        </Button>
      }
    >
      {isPermissionDenied(error) ? <T id="common.insufficientPermissions" /> : message}
    </Alert>
  )
}
