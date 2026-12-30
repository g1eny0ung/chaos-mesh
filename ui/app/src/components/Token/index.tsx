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
import { validateToken } from '@/api/auth'
import type { UtilsAPIError } from '@/openapi/index.schemas'
import { type DashboardToken, saveToken } from '@/zustand/auth'
import { Button, Stack } from '@mui/joy'
import { isAxiosError } from 'axios'
import { useIntl } from 'react-intl'
import { z } from 'zod'

import { message } from '@/components/AutoForm/constraints'
import { Form, TextField, useZodForm } from '@/components/FormField'
import { T } from '@/components/T'

const tokenSchema = z.object({
  name: z.string().trim().min(1, message('auth.addToken.nameValidation')),
  token: z.string().trim().min(1, message('auth.addToken.tokenValidation')),
})

interface TokenProps {
  disabled?: boolean
  onSubmittingChange: (submitting: boolean) => void
}

export default function Token({ disabled, onSubmittingChange }: TokenProps) {
  const intl = useIntl()
  const form = useZodForm({ name: '', token: '' }, tokenSchema)
  const { isSubmitting } = form.formState

  async function submitToken(values: DashboardToken) {
    if (disabled) return
    onSubmittingChange(true)
    const token = values.token.trim()
    try {
      await validateToken(token)
    } catch (error) {
      onSubmittingChange(false)
      const detail = isAxiosError<UtilsAPIError>(error) && error.response?.data?.message
      form.setError('token', { message: detail || intl.formatMessage({ id: 'auth.addToken.invalidToken' }) })
      return
    }

    saveToken({ name: values.name.trim(), token })
    window.location.reload()
  }

  return (
    <Form methods={form} method="post" noValidate onSubmit={submitToken}>
      <Stack spacing={1.5}>
        <TextField
          name="name"
          disabled={isSubmitting}
          label={<T id="auth.addToken.tokenName" />}
          inputProps={{ required: true }}
        />
        <TextField
          name="token"
          disabled={isSubmitting}
          label={<T id="auth.addToken.kubernetesToken" />}
          multiline
          rows={3}
          inputProps={{ required: true, autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
        />
        <Button type="submit" variant="solid" size="sm" fullWidth disabled={disabled} loading={isSubmitting}>
          <T id="auth.addToken.signIn" />
        </Button>
      </Stack>
    </Form>
  )
}
