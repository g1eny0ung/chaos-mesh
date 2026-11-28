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
import { Stale } from '@/api/queryUtils'
import { useGetCommonConfig } from '@/openapi'
import { useAuthStore } from '@/zustand/auth'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import KeyRoundedIcon from '@mui/icons-material/KeyRounded'
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import { Box, Button, Divider, IconButton, Skeleton, Stack, Tooltip, Typography } from '@mui/joy'
import { useQuery } from '@tanstack/react-query'
import copy from 'copy-text-to-clipboard'
import { Suspense, lazy, useEffect, useId, useState } from 'react'
import { useIntl } from 'react-intl'
import { Navigate, useLocation } from 'react-router'

import LoadingOverlay from '@/components/LoadingOverlay'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'

import { useLogout } from '@/lib/useLogout'

const SignIn = lazy(() => import('./SignIn'))

export default function Auth() {
  const { state } = useLocation()
  const authOpen = useAuthStore((state) => state.authOpen)
  const { data: config } = useGetCommonConfig({
    query: {
      enabled: false,
      staleTime: Stale.DAY,
    },
  })

  if (!config?.security_mode) {
    return <Navigate to="/dashboard" replace />
  }

  if (authOpen) {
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
  const tokenName = useAuthStore((state) => state.tokenName)
  const oauthProvider = useAuthStore((state) => state.oauthProvider)
  const token = useAuthStore((state) => state.tokens.find(({ name }) => name === state.tokenName)?.token)
  const [tokenVisible, setTokenVisible] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<{ copied: boolean } | null>(null)
  const tokenId = useId()

  useEffect(() => {
    if (copyFeedback) {
      const timeout = window.setTimeout(() => setCopyFeedback(null), 4000)
      return () => window.clearTimeout(timeout)
    }
  }, [copyFeedback])

  const visibilityLabel = intl.formatMessage({ id: tokenVisible ? 'auth.hideToken' : 'auth.showToken' })

  async function copyToken() {
    if (!token) {
      return
    }

    let copied = false
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(token)
        copied = true
      } else {
        copied = copy(token)
      }
    } catch {
      copied = false
    }

    setCopyFeedback({ copied })
  }

  return (
    <>
      <PageHeader icon={<KeyRoundedIcon />} title={<T id="auth.title" />} />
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
              <T id={oauthProvider ? `auth.${oauthProvider}` : 'settings.addToken.kubernetesToken'} />
            </Typography>
          </Box>
          {oauthProvider === 'gcp' && <GoogleEmail />}
          {!oauthProvider && (
            <Box>
              <Typography component="dt" level="title-sm" sx={{ mb: 0.5 }}>
                <T id="common.name" />
              </Typography>
              <Typography component="dd" level="body-sm" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {tokenName}
              </Typography>
            </Box>
          )}
          {token && (
            <Box>
              <Typography component="dt" level="title-sm" sx={{ mb: 0.75 }}>
                <T id="settings.addToken.token" />
              </Typography>
              <Box component="dd" sx={{ m: 0 }}>
                <Box
                  sx={{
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
                    {tokenVisible ? token : '••••••••••••'}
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
                      {tokenVisible ? (
                        <VisibilityOffOutlinedIcon sx={{ fontSize: 16 }} />
                      ) : (
                        <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
                      )}
                    </IconButton>
                  </Tooltip>
                  <Button
                    type="button"
                    size="sm"
                    variant="soft"
                    color="neutral"
                    startDecorator={<ContentCopyOutlinedIcon sx={{ fontSize: 16 }} />}
                    onClick={copyToken}
                    sx={{ flexShrink: 0 }}
                  >
                    <T id="common.copy" />
                  </Button>
                </Box>
                <Box role="status">
                  {copyFeedback && (
                    <Typography level="body-xs" color={copyFeedback.copied ? 'success' : 'danger'} sx={{ mt: 0.75 }}>
                      <T id={copyFeedback.copied ? 'common.copied' : 'common.copyFailed'} />
                    </Typography>
                  )}
                </Box>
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
            startDecorator={<LogoutRoundedIcon sx={{ fontSize: 16 }} />}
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
