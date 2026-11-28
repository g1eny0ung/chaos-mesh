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
import { clearLegacyOAuthCookies, clearOIDCCookies, getGCPSession, readOIDCCookies } from '@/api/auth'
import { applyAPIAuthentication, applyErrorHandling } from '@/api/interceptors'
import { Stale } from '@/api/queryUtils'
import { useGetCommonConfig } from '@/openapi'
import { useAuthActions, useAuthStore } from '@/zustand/auth'
import { useComponentActions, useComponentStore } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import Alert from '@mui/joy/Alert'
import Box from '@mui/joy/Box'
import Button from '@mui/joy/Button'
import CssBaseline from '@mui/joy/CssBaseline'
import { CssVarsProvider, extendTheme, useColorScheme } from '@mui/joy/styles'
import { THEME_ID as MATERIAL_THEME_ID, ThemeProvider, createTheme } from '@mui/material/styles'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Outlet, createPath, useLocation, useMatch } from 'react-router'

import AppSnackbar from '@/components/AppSnackbar'
import ConfirmDialog from '@/components/ConfirmDialog'
import { RouteHeadTitle } from '@/components/HeadTitle'
import Sidebar from '@/components/Layout/Sidebar'
import LoadingOverlay from '@/components/LoadingOverlay'
import { T } from '@/components/T'
import { TokenFormValues } from '@/components/Token'

import insertCommonStyle from '@/lib/d3/insertCommonStyle'
import LS from '@/lib/localStorage'

import styles from './signInBackground.module.css'

const joyTheme = extendTheme({
  components: {
    JoyChip: { defaultProps: { variant: 'outlined' } },
  },
})

const materialTheme = {
  [MATERIAL_THEME_ID]: createTheme({
    components: {
      MuiSvgIcon: {
        styleOverrides: {
          root: { margin: 'var(--Icon-margin)' },
        },
      },
    },
  }),
}

type JoyThemeMode = 'light' | 'dark' | 'system'

const JoyThemeSync = ({ mode }: { mode: JoyThemeMode }) => {
  const { mode: joyMode, setMode } = useColorScheme()

  useEffect(() => {
    if (joyMode !== mode) {
      setMode(mode)
    }
  }, [joyMode, mode, setMode])

  return null
}

const TopContainer = () => {
  const location = useLocation()
  const authRoute = useMatch('/auth')
  const alert = useComponentStore((state) => state.alert)
  const alertId = useComponentStore((state) => state.alertId)
  const alertOpen = useComponentStore((state) => state.alertOpen)
  const confirm = useComponentStore((state) => state.confirm)
  const confirmOpen = useComponentStore((state) => state.confirmOpen)
  const { setAlert, setAlertOpen, setConfirmOpen } = useComponentActions()
  const authOpen = useAuthStore((state) => state.authOpen)
  const theme = useSystemStore((state) => state.theme)
  const { setAuthOpen, setTokenName, setTokens, setOAuthProvider, finishInitialization, removeToken } = useAuthActions()
  const joyThemeMode: JoyThemeMode = theme === 'auto' ? 'system' : theme

  const loading = useAuthStore((state) => !state.initialized)

  const { data, isError, isFetching, refetch } = useGetCommonConfig({
    query: {
      staleTime: Stale.DAY,
    },
  })

  const signInRequired = !!data?.security_mode && authOpen
  const showSidebar = !loading && !signInRequired
  const gcpEnabled = !!(data?.security_mode && data.gcp_security_mode)
  const {
    data: gcpAuthenticated,
    isError: gcpSessionError,
    isFetching: gcpSessionFetching,
    refetch: refetchGCPSession,
  } = useQuery({
    queryKey: ['gcp-auth-session'],
    queryFn: ({ signal }) => getGCPSession(signal),
    enabled: gcpEnabled && loading,
    retry: false,
  })

  useEffect(() => {
    if (!loading || !data || (gcpEnabled && gcpAuthenticated === undefined)) {
      return
    }

    clearLegacyOAuthCookies()
    if (data.security_mode) {
      const oidc = data.oidc_security_mode ? readOIDCCookies() : undefined
      if (gcpEnabled && gcpAuthenticated) {
        if (oidc) {
          clearOIDCCookies()
        }
        applyAPIAuthentication({ method: 'gcp' })
        setOAuthProvider('gcp')
      } else if (oidc) {
        applyAPIAuthentication({ method: 'oidc', ...oidc })
        setOAuthProvider('oidc')
      } else {
        const savedTokens = LS.get('token')
        const savedTokenName = LS.get('token-name')
        const tokens: TokenFormValues[] = savedTokens && savedTokenName ? JSON.parse(savedTokens) : []
        const activeToken = tokens.find(({ name }) => name === savedTokenName)

        if (activeToken?.token && savedTokenName) {
          applyAPIAuthentication(activeToken.token)
          setTokens(tokens)
          setTokenName(savedTokenName)
        } else {
          setAuthOpen(true)
        }
      }
    }

    finishInitialization()
  }, [
    data,
    finishInitialization,
    gcpAuthenticated,
    gcpEnabled,
    loading,
    setAuthOpen,
    setOAuthProvider,
    setTokenName,
    setTokens,
  ])

  useEffect(() => {
    insertCommonStyle()
    return applyErrorHandling({
      openAlert: setAlert,
      removeToken,
      expiredSessionMessage: <T id="auth.sessionExpired" />,
    })
  }, [removeToken, setAlert])

  return (
    <ThemeProvider theme={materialTheme}>
      <CssVarsProvider
        theme={joyTheme}
        defaultMode={joyThemeMode}
        modeStorageKey="chaos-mesh-joy-theme-mode"
        disableTransitionOnChange
      >
        <JoyThemeSync mode={joyThemeMode} />
        <RouteHeadTitle />
        <CssBaseline />
        <Box sx={{ display: 'flex', height: '100dvh', overflow: 'hidden' }}>
          {showSidebar && <Sidebar config={data} ready />}
          <Box
            component="main"
            className={signInRequired && authRoute ? styles.signInBackground : undefined}
            sx={{
              position: 'relative',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              height: '100dvh',
              minWidth: 0,
              minHeight: 0,
              overflowY: 'auto',
              p: 2,
              pt: showSidebar ? 8 : 2,
              '@media (min-width: 768px)': {
                p: 4,
                pt: 4,
              },
            }}
          >
            {loading && (isError || gcpSessionError) ? (
              <Alert
                color="danger"
                endDecorator={
                  <Button
                    color="danger"
                    size="sm"
                    variant="soft"
                    disabled={isFetching || gcpSessionFetching}
                    onClick={() => void (gcpSessionError ? refetchGCPSession() : refetch())}
                  >
                    <T id="common.retry" />
                  </Button>
                }
              >
                <T id={gcpSessionError ? 'auth.sessionLoadFailed' : 'dashboard.configLoadFailed'} />
              </Alert>
            ) : loading ? (
              <LoadingOverlay contained />
            ) : signInRequired && !authRoute ? (
              <Navigate to="/auth" replace state={{ returnTo: createPath(location) }} />
            ) : (
              <Outlet />
            )}
          </Box>
        </Box>
        <AppSnackbar
          key={alertId}
          message={alert.message}
          open={alertOpen}
          severity={alert.type}
          onClose={() => setAlertOpen(false)}
        />
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          title={confirm.title}
          description={confirm.description}
          onConfirm={confirm.handle}
        />
      </CssVarsProvider>
    </ThemeProvider>
  )
}

export default TopContainer
