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
import { gcpEmailQuery } from '@/api/auth'
import { useGetCommonConfig } from '@/openapi'
import { useAuthStore, useSignedIn } from '@/zustand/auth'
import { Box, Button, Divider, IconButton, Skeleton, Stack, Tooltip, Typography } from '@mui/joy'
import { useQuery } from '@tanstack/react-query'
import { CopyIcon, EyeIcon, EyeOffIcon, KeyRoundIcon, LogOutIcon } from 'lucide-react'
import { Suspense, lazy, useId, useState } from 'react'
import { useIntl } from 'react-intl'
import { Navigate, useLocation } from 'react-router'

import LoadingOverlay from '@/components/LoadingOverlay'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'

import { copyText } from '@/lib/copyText'
import { useLogout } from '@/lib/useLogout'

const SignIn = lazy(() => import('./SignIn'))

export default function Auth() {
  const { state } = useLocation()
  const signedIn = useSignedIn()
  const { data: config } = useGetCommonConfig({ query: { enabled: false } })

  if (!config?.security_mode) {
    return <Navigate to="/dashboard" replace />
  }

  if (!signedIn) {
    return (
      <Suspense fallback={<LoadingOverlay contained />}>
        <SignIn config={config} />
      </Suspense>
    )
  }

  const returnTo = state?.returnTo
  if (typeof returnTo === 'string' && /^\/(?![/\\])/.test(returnTo)) {
    return <Navigate to={returnTo} replace />
  }

  return <Session />
}

function Session() {
  const intl = useIntl()
  const handleLogout = useLogout()
  const activeToken = useAuthStore((state) => state.activeToken)
  const oauthProvider = useAuthStore((state) => state.oauthProvider)
  const [tokenVisible, setTokenVisible] = useState(false)
  const tokenId = useId()
  const visibilityLabel = intl.formatMessage({ id: tokenVisible ? 'auth.hideToken' : 'auth.showToken' })

  return (
    <>
      <PageHeader icon={<KeyRoundIcon />} title={<T id="auth.title" />} />
      <PanelCard sx={{ maxWidth: 720, width: '100%', gap: 2 }}>
        <Typography component="h2" level="title-lg">
          <T id="auth.account" />
        </Typography>
        <Stack component="dl" spacing={2} sx={{ m: 0 }}>
          <Box>
            <Typography component="dt" level="title-sm" sx={{ mb: 0.5 }}>
              <T id="auth.signInMethod" />
            </Typography>
            <Typography component="dd" level="body-sm" sx={{ m: 0 }}>
              <T id={oauthProvider ? `auth.${oauthProvider}` : 'auth.addToken.kubernetesToken'} />
            </Typography>
          </Box>
          {oauthProvider === 'gcp' && <GoogleEmail />}
          {activeToken && (
            <Box>
              <Typography component="dt" level="title-sm" sx={{ mb: 0.5 }}>
                <T id="common.name" />
              </Typography>
              <Typography component="dd" level="body-sm" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {activeToken.name}
              </Typography>
            </Box>
          )}
          {activeToken && (
            <Box>
              <Typography component="dt" level="title-sm" sx={{ mb: 0.75 }}>
                <T id="auth.addToken.token" />
              </Typography>
              <Box
                component="dd"
                sx={{
                  m: 0,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 1,
                  p: 0.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 'sm',
                  bgcolor: 'background.level1',
                }}
              >
                <Typography
                  id={tokenId}
                  component="code"
                  level="body-sm"
                  aria-hidden={!tokenVisible}
                  sx={{ flex: 1, minWidth: 0, py: 0.75, px: 0.75, fontFamily: 'code', overflowWrap: 'anywhere' }}
                >
                  {tokenVisible ? activeToken.token : '••••••••••••'}
                </Typography>
                <Tooltip title={visibilityLabel}>
                  <IconButton
                    type="button"
                    size="sm"
                    variant="plain"
                    color="neutral"
                    aria-label={visibilityLabel}
                    aria-controls={tokenId}
                    onClick={() => setTokenVisible((visible) => !visible)}
                  >
                    {tokenVisible ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </IconButton>
                </Tooltip>
                <Button
                  type="button"
                  size="sm"
                  variant="soft"
                  color="neutral"
                  startDecorator={<CopyIcon />}
                  onClick={() => copyText(activeToken.token)}
                  sx={{ flexShrink: 0 }}
                >
                  <T id="common.copy" />
                </Button>
              </Box>
            </Box>
          )}
        </Stack>
        <Divider />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="button"
            size="sm"
            variant="outlined"
            color="danger"
            startDecorator={<LogOutIcon />}
            onClick={handleLogout}
          >
            <T id="common.logout" />
          </Button>
        </Box>
      </PanelCard>
    </>
  )
}

function GoogleEmail() {
  const { data: email, isFetching, isFetched, refetch } = useQuery(gcpEmailQuery)

  return (
    <Box>
      <Typography component="dt" level="title-sm" sx={{ mb: 0.5 }}>
        <T id="auth.email" />
      </Typography>
      <Stack component="dd" spacing={0.5} sx={{ m: 0, alignItems: 'flex-start' }} aria-busy={isFetching}>
        {email ? (
          <Typography level="title-md" sx={{ overflowWrap: 'anywhere', maxWidth: '100%' }}>
            {email}
          </Typography>
        ) : !isFetched && isFetching ? (
          <Skeleton variant="text" level="title-md" width="18ch" />
        ) : (
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography level="body-sm">
              <T id="auth.emailUnavailable" />
            </Typography>
            <Button
              type="button"
              size="sm"
              variant="plain"
              color="neutral"
              loading={isFetching}
              onClick={() => void refetch()}
            >
              <T id="common.retry" />
            </Button>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}
