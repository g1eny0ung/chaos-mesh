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
import { useFormikContext } from 'formik'

import { TextField } from '@/components/FormField'

export default function StatusCheckFields() {
  const { getFieldMeta } = useFormikContext()
  const url = getFieldMeta('statusCheck.http.url')
  const statusCode = getFieldMeta('statusCheck.http.criteria.statusCode')

  return (
    <>
      <TextField
        type="url"
        name="statusCheck.http.url"
        label="URL"
        placeholder="http://my-service/health"
        error={url.touched && !!url.error}
        helperText={url.touched && url.error}
      />
      <TextField
        name="statusCheck.http.criteria.statusCode"
        label="Expected status code"
        error={statusCode.touched && !!statusCode.error}
        helperText={
          statusCode.touched && statusCode.error ? statusCode.error : 'A single code or range, such as 200-299.'
        }
      />
    </>
  )
}
