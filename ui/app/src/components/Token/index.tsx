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
import { applyAPIAuthentication, resetAPIAuthentication } from '@/api/interceptors'
import { getExperimentsState } from '@/openapi'
import { useAuthActions, useAuthStore } from '@/zustand/auth'
import { useComponentActions } from '@/zustand/component'
import { Button, Stack } from '@mui/joy'
import { Form, Formik, FormikHelpers } from 'formik'
import { useIntl } from 'react-intl'

import { TextField } from '@/components/FormField'
import i18n, { T } from '@/components/T'

import { validateName } from '@/lib/formikhelpers'

export interface TokenFormValues {
  name: string
  token: string
}

interface TokenProps {
  onSubmitCallback?: (values: TokenFormValues) => void
}

const Token = ({ onSubmitCallback }: TokenProps) => {
  const intl = useIntl()
  const validateToken = (value: string) => {
    if (value === '') {
      return i18n('settings.addToken.tokenValidation', intl)
    }
  }

  const { setAlert } = useComponentActions()
  const tokens = useAuthStore((state) => state.tokens)
  const { setTokens, setTokenName } = useAuthActions()

  const saveToken = (values: TokenFormValues) => {
    setTokens([...tokens, values])
    setTokenName(values.name)
  }

  const submitToken = async (values: TokenFormValues, { setFieldError, resetForm }: FormikHelpers<TokenFormValues>) => {
    if (tokens.some((token) => token.name === values.name)) {
      setAlert({
        type: 'warning',
        message: i18n('settings.addToken.duplicateDesc', intl),
      })

      return
    }

    applyAPIAuthentication(values.token)

    function restSteps() {
      saveToken(values)

      if (typeof onSubmitCallback === 'function') {
        onSubmitCallback(values)
      }

      resetForm()
    }

    // Test the validity of the token in advance
    await getExperimentsState()
      .then(restSteps)
      .catch((error) => {
        const data = error.response?.data

        if (
          data &&
          (data.type === 'error.api.no_cluster_privilege' || data.type === 'error.api.no_namespace_privilege')
        ) {
          restSteps()

          return
        }

        setFieldError('token', i18n('settings.addToken.invalidToken', intl))

        resetAPIAuthentication()
      })
  }

  return (
    <Formik initialValues={{ name: '', token: '' }} onSubmit={submitToken} validateOnBlur={false}>
      {({ errors, isSubmitting, touched }) => {
        const nameError = touched.name && errors.name
        const tokenError = touched.token && errors.token

        return (
          <Form method="post" noValidate>
            <Stack spacing={1.5}>
              <TextField
                name="name"
                label={<T id="settings.addToken.tokenName" />}
                inputProps={{ required: true, 'aria-invalid': Boolean(nameError) }}
                validate={validateName(i18n('settings.addToken.nameValidation', intl))}
                helperText={nameError && <span role="alert">{nameError}</span>}
                error={Boolean(nameError)}
              />
              <TextField
                name="token"
                label={<T id="settings.addToken.kubernetesToken" />}
                multiline
                rows={3}
                inputProps={{
                  required: true,
                  'aria-invalid': Boolean(tokenError),
                  autoCapitalize: 'none',
                  autoCorrect: 'off',
                  spellCheck: false,
                }}
                validate={validateToken}
                helperText={tokenError && <span role="alert">{tokenError}</span>}
                error={Boolean(tokenError)}
              />
              <Button type="submit" variant="solid" size="sm" fullWidth loading={isSubmitting}>
                <T id="settings.addToken.signIn" />
              </Button>
            </Stack>
          </Form>
        )
      }}
    </Formik>
  )
}

export default Token
