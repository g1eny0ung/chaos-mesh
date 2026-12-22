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
import { type OAuthProvider, clearLegacyOAuthCookies, getSessionProvider } from '@/api/auth'
import { applyAPIAuthentication, applyErrorHandling } from '@/api/interceptors'
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces, useGetCommonConfig, useGetCommonQueryNamespaces } from '@/openapi'
import { getSavedToken, useAuthActions, useAuthStore, useSignedIn } from '@/zustand/auth'
import { useComponentActions, useComponentStore } from '@/zustand/component'
import { useSystemStore } from '@/zustand/system'
import Alert from '@mui/joy/Alert'
import Box from '@mui/joy/Box'
import Button from '@mui/joy/Button'
import CssBaseline from '@mui/joy/CssBaseline'
import { CssVarsProvider, extendTheme, useColorScheme } from '@mui/joy/styles'
import { THEME_ID as MATERIAL_THEME_ID, ThemeProvider, createTheme } from '@mui/material/styles'
import { useQuery } from '@tanstack/react-query'
import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon, MinusIcon, XIcon } from 'lucide-react'
import { type ComponentProps, useEffect, useMemo } from 'react'
import { Link, Navigate, Outlet, createPath, useLocation, useMatch } from 'react-router'

import AppSnackbar from '@/components/AppSnackbar'
import ConfirmDialog from '@/components/ConfirmDialog'
import { RouteHeadTitle } from '@/components/HeadTitle'
import Sidebar from '@/components/Layout/Sidebar'
import { sidebarRailMediaQuery } from '@/components/Layout/breakpoints'
import LoadingOverlay from '@/components/LoadingOverlay'
import { T } from '@/components/T'

import LS from '@/lib/localStorage'

import styles from './signInBackground.module.css'

const createTitles: Record<string, string> = {
  '/experiments': 'newExperiment.create',
  '/schedules': 'newSchedule.title',
  '/workflows': 'newWorkflow.title',
}

const inlineIcon = { '--Icon-fontSize': 'calc(1em + 2px)' }
const withInlineIcons = { styleOverrides: { startDecorator: inlineIcon, endDecorator: inlineIcon } }

const iconButton = {
  styleOverrides: { root: { '--Icon-fontSize': 'calc(var(--IconButton-size, 2.25rem) / 2 + 2px)' } },
}

// Joy's ModalClose always supplies its own icon as children.
function ModalCloseButton(props: ComponentProps<'button'>) {
  return (
    <button type="button" {...props}>
      <XIcon />
    </button>
  )
}

const joyTheme = extendTheme({
  components: {
    JoyButton: withInlineIcons,
    JoyMenuButton: { styleOverrides: { root: inlineIcon } },
    JoyInput: withInlineIcons,
    JoySelect: { ...withInlineIcons, defaultProps: { indicator: <ChevronsUpDownIcon size={16} /> } },
    JoyAutocomplete: { defaultProps: { clearIcon: <XIcon size={16} />, popupIcon: <ChevronDownIcon size={16} /> } },
    JoyCheckbox: { defaultProps: { checkedIcon: <CheckIcon />, indeterminateIcon: <MinusIcon /> } },
    JoyTypography: withInlineIcons,
    JoyIconButton: iconButton,
    JoyModalClose: { ...iconButton, defaultProps: { component: ModalCloseButton } },
    JoyChipDelete: { defaultProps: { children: <XIcon /> } },
    JoyChip: { defaultProps: { variant: 'outlined' } },
  },
})

const materialTheme = { [MATERIAL_THEME_ID]: createTheme() }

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
  const settings = useMatch('/settings')
  const detail = useMatch('/:resource/:uuid')
  const listPath = useMatch('/:resource')?.pathnameBase
  const createTitle = listPath && createTitles[listPath]
  const create = useMatch('/:resource/new')
  const namespace = useAuthStore((state) => state.namespace)
  const alert = useComponentStore((state) => state.alert)
  const alertId = useComponentStore((state) => state.alertId)
  const alertOpen = useComponentStore((state) => state.alertOpen)
  const confirm = useComponentStore((state) => state.confirm)
  const confirmOpen = useComponentStore((state) => state.confirmOpen)
  const { setAlert, setAlertOpen, setConfirmOpen } = useComponentActions()
  const signedIn = useSignedIn()
  const theme = useSystemStore((state) => state.theme)
  const { setNamespace, finishInitialization, removeToken } = useAuthActions()
  const joyThemeMode: JoyThemeMode = theme === 'auto' ? 'system' : theme

  const loading = useAuthStore((state) => !state.initialized)

  const { data, isError, isFetching, refetch } = useGetCommonConfig({
    query: {
      staleTime: Stale.DAY,
    },
  })

  const signInRequired = !loading && !!data?.security_mode && !signedIn
  const showSidebar = !loading && !signInRequired
  const providers: OAuthProvider[] = []
  if (data?.security_mode) {
    if (data.gcp_security_mode) providers.push('gcp')
    if (data.oidc_security_mode) providers.push('oidc')
  }
  const checkSession = providers.length > 0
  const {
    data: provider,
    isError: sessionError,
    isFetching: sessionFetching,
    refetch: refetchSession,
  } = useQuery({
    queryKey: ['auth-session', providers],
    queryFn: ({ signal }) => getSessionProvider(providers, signal),
    enabled: checkSession && loading,
    retry: false,
  })

  useEffect(() => {
    if (!loading || !data || (checkSession && provider === undefined && !sessionError)) {
      return
    }

    const activeToken = data.security_mode && !provider ? getSavedToken() : null

    if (provider) {
      applyAPIAuthentication({ method: provider })
    } else if (activeToken) {
      applyAPIAuthentication(activeToken.token)
    }

    finishInitialization(provider ?? null, activeToken)
  }, [checkSession, data, finishInitialization, loading, provider, sessionError])

  // Initialization may finish on the token form while the session endpoint is unavailable.
  const retrySession = async () => {
    const result = await refetchSession()
    if (result.isSuccess && result.data) {
      applyAPIAuthentication({ method: result.data })
      finishInitialization(result.data, null)
    }
  }

  useEffect(() => {
    // The sign-in form and RBAC preview display their own request errors.
    if (signInRequired) return

    clearLegacyOAuthCookies()
    return applyErrorHandling({
      openAlert: setAlert,
      removeToken,
      expiredSessionMessage: <T id="auth.sessionExpired" />,
    })
  }, [removeToken, setAlert, signInRequired])

  const { data: scope, isError: scopeError } = useGetCommonQueryNamespaces({
    query: { enabled: showSidebar, staleTime: Infinity, retry: false },
  })
  const options = useMemo(() => {
    if (!scope || !showSidebar) return []
    return scope.all ? ['All', ...scope.namespaces] : scope.namespaces
  }, [scope, showSidebar])

  useEffect(() => {
    if (!options.length) return
    const saved = LS.get('global-namespace')
    setNamespace(saved && options.includes(saved) ? saved : options[0])
  }, [options, setNamespace])

  const ready = options.includes(namespace)
  const noAccess = scope && !options.length

  // Creation targets follow the deployment scope, independently of list permissions.
  const { data: targets, isError: targetError } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: showSidebar && !!create, staleTime: Stale.DAY },
  })
  const createReady = targets && (ready || noAccess)
  // Template ConfigMaps and UID reads are authorized independently of Chaos resource lists.
  const pageReady =
    ready ||
    (noAccess && listPath === '/templates') ||
    (noAccess && detail && ['experiments', 'schedules', 'workflows', 'archives'].includes(detail.params.resource!))
  const namespaceError = scopeError || (create && targetError)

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
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column-reverse',
            height: '100dvh',
            overflow: 'hidden',
            [sidebarRailMediaQuery]: { flexDirection: 'row' },
          }}
        >
          {showSidebar && <Sidebar config={data} ready={ready} />}
          <Box
            component="main"
            className={signInRequired && authRoute ? styles.signInBackground : undefined}
            sx={{
              position: 'relative',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              minHeight: 0,
              overflowY: 'auto',
              p: 1.5,
              [sidebarRailMediaQuery]: { p: 4 },
            }}
          >
            {loading && isError ? (
              <Alert
                color="danger"
                endDecorator={
                  <Button color="danger" size="sm" variant="soft" disabled={isFetching} onClick={() => void refetch()}>
                    <T id="common.retry" />
                  </Button>
                }
              >
                <T id="dashboard.configLoadFailed" />
              </Alert>
            ) : loading ? (
              <LoadingOverlay contained />
            ) : signInRequired && !authRoute ? (
              <Navigate to="/auth" replace state={{ returnTo: createPath(location) }} />
            ) : authRoute || settings || (create && createReady) ? (
              <Outlet
                context={signInRequired && (sessionError || sessionFetching) ? { retrySession, sessionFetching } : null}
              />
            ) : !create && pageReady ? (
              <Outlet key={namespace} />
            ) : namespaceError || (noAccess && !create) ? (
              <Alert
                color="warning"
                endDecorator={
                  noAccess &&
                  createTitle && (
                    <Button component={Link} to={listPath + '/new'} color="warning" size="sm" variant="soft">
                      <T id={createTitle} />
                    </Button>
                  )
                }
              >
                <T id={namespaceError ? 'common.namespaceError' : 'common.noNamespaces'} />
              </Alert>
            ) : (
              <LoadingOverlay contained />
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
