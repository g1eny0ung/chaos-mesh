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
import { isNotFound, isPermissionDenied } from '@/api/queryUtils'
import { Alert } from '@mui/joy'

import { T } from '@/components/T'

export default function ReadError({ error, denied = false }: { error?: unknown; denied?: boolean }) {
  const missing = isNotFound(error)
  const forbidden = denied || isPermissionDenied(error)
  return (
    <Alert role="alert" color={forbidden || missing ? 'warning' : 'danger'}>
      <T id={forbidden ? 'common.readDenied' : missing ? 'common.readMissing' : 'common.readFailed'} />
    </Alert>
  )
}
