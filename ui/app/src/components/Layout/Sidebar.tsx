/*
 * Copyright 2025 Chaos Mesh Authors.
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
import type { ConfigChaosDashboardConfig } from '@/openapi/index.schemas'
import { useAuthStore } from '@/zustand/auth'
import { useResolvedTheme } from '@/zustand/system'
import Box from '@mui/joy/Box'
import Button from '@mui/joy/Button'
import Divider from '@mui/joy/Divider'
import IconButton from '@mui/joy/IconButton'
import List from '@mui/joy/List'
import ListItem from '@mui/joy/ListItem'
import ListItemButton from '@mui/joy/ListItemButton'
import ListItemContent from '@mui/joy/ListItemContent'
import ListSubheader from '@mui/joy/ListSubheader'
import Sheet from '@mui/joy/Sheet'
import Tooltip from '@mui/joy/Tooltip'
import Typography from '@mui/joy/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useQuery } from '@tanstack/react-query'
import GoogleIcon from '@thesvg/react/google'
import {
  ActivityIcon,
  ArchiveIcon,
  BookOpenIcon,
  CircleUserRoundIcon,
  ClockIcon,
  FlaskConicalIcon,
  HouseIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  LogOutIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  SearchIcon,
  SettingsIcon,
  WorkflowIcon,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { Link, NavLink, matchPath, useLocation } from 'react-router'

import GlobalSearch from '@/components/GlobalSearch'

import LS from '@/lib/localStorage'
import { useLogout } from '@/lib/useLogout'

import logoMiniWhite from '@/images/logo-mini-white.svg'
import logoMini from '@/images/logo-mini.svg'

import NamespacePicker from './NamespacePicker'
import './brand.css'
import { sidebarRailBreakpoint, sidebarRailMediaQuery } from './breakpoints'

const insights = [
  { icon: <LayoutDashboardIcon />, to: 'dashboard' },
  { icon: <ActivityIcon />, to: 'events' },
]

const resources = [
  { icon: <WorkflowIcon />, to: 'workflows' },
  { icon: <ClockIcon />, to: 'schedules' },
  { icon: <FlaskConicalIcon />, to: 'experiments' },
]

const library = [
  { icon: <LibraryIcon />, to: 'templates' },
  { icon: <ArchiveIcon />, to: 'archives' },
]

const authItem = { icon: <KeyRoundIcon />, to: 'auth' }
const settingsItem = { icon: <SettingsIcon />, to: 'settings' }
const docsItem = { icon: <BookOpenIcon />, href: 'https://chaos-mesh.org/docs', label: 'common.doc' }

type NavItem = { icon: React.ReactNode } & ({ to: string } | { href: string; label: string })

interface NavGroupProps {
  collapsed: boolean
  items: NavItem[]
  onNavigate: () => void
  title?: string
  children?: React.ReactNode
}

function getStoredCollapsedPreference(): boolean | null {
  try {
    const storedValue = LS.get('sidebar-collapsed')
    if (storedValue === 'true') return true
    if (storedValue === 'false') return false
    return null
  } catch {
    return null
  }
}

function NavGroup({ collapsed, items, onNavigate, title, children }: NavGroupProps) {
  const intl = useIntl()
  const { pathname } = useLocation()

  return (
    <List
      size="sm"
      sx={{
        '--ListItem-radius': (theme) => theme.vars.radius.sm,
        '--List-gap': '2px',
        ...(collapsed ? { '--ListItem-paddingX': '0px' } : {}),
      }}
    >
      {title && !collapsed && (
        <ListSubheader sx={{ fontWeight: '700' }}>{intl.formatMessage({ id: title })}</ListSubheader>
      )}
      {children}
      {items.map((item) => {
        const external = 'href' in item
        const label = intl.formatMessage({ id: external ? item.label : `${item.to}.title` })
        const link = external
          ? { component: 'a' as const, href: item.href, target: '_blank', rel: 'noreferrer' }
          : {
              component: NavLink,
              to: item.to,
              onClick: onNavigate,
              selected: Boolean(matchPath({ path: item.to, end: false }, pathname)),
            }

        return (
          <ListItem key={external ? item.href : item.to} className={external ? undefined : `tutorial-${item.to}`}>
            <Tooltip title={collapsed ? label : ''} placement="right">
              <ListItemButton
                {...link}
                aria-label={collapsed ? label : undefined}
                sx={{
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  px: collapsed ? 1 : undefined,
                  '& svg': { fontSize: 18, flexShrink: 0 },
                }}
              >
                {item.icon}
                {!collapsed && (
                  <ListItemContent>
                    <Typography level="title-sm">{label}</Typography>
                  </ListItemContent>
                )}
              </ListItemButton>
            </Tooltip>
          </ListItem>
        )
      })}
    </List>
  )
}

export default function Sidebar({ config, ready }: { config?: ConfigChaosDashboardConfig; ready: boolean }) {
  const location = useLocation()
  const securityMode = config?.security_mode
  const intl = useIntl()
  const theme = useResolvedTheme()
  const miniLogo = theme === 'light' ? logoMini : logoMiniWhite
  const brand = (
    <Typography
      component="span"
      level="title-md"
      startDecorator={<img src={miniLogo} alt="" width={20} height={20} />}
      sx={{
        fontFamily: '"Inter SemiBold", var(--joy-fontFamily-body)',
        fontWeight: 600,
        letterSpacing: '-0.02em',
        color: theme === 'light' ? '#172d72' : '#fff',
      }}
    >
      Chaos Mesh
    </Typography>
  )
  const tokenName = useAuthStore((state) => state.activeToken?.name)
  const oauthProvider = useAuthStore((state) => state.oauthProvider)
  const isGoogleSession = securityMode === true && oauthProvider === 'gcp'
  const { data: email } = useQuery({ ...gcpEmailQuery, enabled: isGoogleSession })
  const providerName = oauthProvider ? intl.formatMessage({ id: `auth.${oauthProvider}` }) : tokenName
  const sessionName = (isGoogleSession ? email : null) ?? providerName
  const isDesktop = useMediaQuery(sidebarRailBreakpoint)
  const isLarge = useMediaQuery('(min-width: 1280px)')
  const [manualCollapsed, setManualCollapsed] = useState(getStoredCollapsedPreference)
  const isCollapsed = isDesktop && (manualCollapsed ?? !isLarge)
  const [mobileOpen, setMobileOpen] = useState(false)
  if (isDesktop && mobileOpen) setMobileOpen(false)
  const [searchLocation, setSearchLocation] = useState<typeof location>()
  const searchOpen = searchLocation === location
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const logoLinkRef = useRef<HTMLAnchorElement>(null)

  const navigationLabel = intl.formatMessage({ id: 'sidebar.navigation' })
  const menuLabel = intl.formatMessage({ id: 'sidebar.menu' })
  const searchLabel = intl.formatMessage({ id: 'search.open' })
  const searchShortcut = /Mac|iPad|iPhone|iPod/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
  const searchButtonProps = {
    'aria-label': searchLabel,
    'aria-haspopup': 'dialog' as const,
    'aria-keyshortcuts': 'Meta+K Control+K',
    onClick: () => setSearchLocation(location),
  }
  const homeLabel = intl.formatMessage({ id: 'sidebar.home' })
  const toggleLabel = intl.formatMessage({ id: isCollapsed ? 'sidebar.expand' : 'sidebar.collapse' })
  const dashboardLabel = intl.formatMessage({ id: 'dashboard.title' })
  const accountLabel = intl.formatMessage({ id: 'auth.account' })
  const logoutLabel = intl.formatMessage({ id: 'common.logout' })
  const preferences = securityMode ? [authItem, settingsItem, docsItem] : [settingsItem, docsItem]

  const closeMobileSidebar = useCallback((restoreFocus = false) => {
    setMobileOpen(false)

    if (restoreFocus) {
      window.requestAnimationFrame(() => openButtonRef.current?.focus())
    }
  }, [])

  const handleNavigate = () => {
    if (mobileOpen) closeMobileSidebar()
    if (!isDesktop) document.querySelector('main')?.scrollTo(0, 0)
  }
  const handleLogout = useLogout()

  function toggleCollapsed() {
    const nextCollapsed = !isCollapsed
    setManualCollapsed(nextCollapsed)
    try {
      LS.set('sidebar-collapsed', String(nextCollapsed))
    } catch {
      // Keep the sidebar usable when storage is unavailable.
    }
  }

  const collapseToggle = (
    <Tooltip title={toggleLabel} placement="right">
      <IconButton
        aria-label={toggleLabel}
        size="sm"
        variant="plain"
        color="neutral"
        onClick={toggleCollapsed}
        sx={{ alignSelf: 'center', flexShrink: 0, '& svg': { fontSize: 18 } }}
      >
        {isCollapsed ? <MenuIcon /> : <PanelLeftCloseIcon />}
      </IconButton>
    </Tooltip>
  )

  useEffect(() => {
    if (mobileOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
      if (event.defaultPrevented || event.isComposing) return
      if (!searchOpen) {
        if (document.body.classList.contains('driver-active')) return
        // Workflow drawers stay mounted while closed.
        const overlays = document.querySelectorAll('[aria-modal="true"], [role="menu"]')
        if (Array.from(overlays).some((element) => !element.closest('[aria-hidden="true"]'))) return
        if (
          event.target instanceof Element &&
          event.target.closest('input,textarea,select,[contenteditable],[role="dialog"],[role="listbox"]')
        )
          return
      }

      event.preventDefault()
      if (!event.repeat) setSearchLocation(location)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [location, mobileOpen, searchOpen])

  useEffect(() => {
    if (!mobileOpen) return

    const main = document.querySelector('main')
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobileSidebar(true)
      }
    }

    main?.setAttribute('inert', '')
    document.addEventListener('keydown', handleKeyDown)
    logoLinkRef.current?.focus()

    return () => {
      main?.removeAttribute('inert')
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeMobileSidebar, mobileOpen])

  return (
    <>
      <Box
        component="footer"
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          '& .MuiIconButton-root': { '--IconButton-size': '44px' },
          flexShrink: 0,
          px: 0.5,
          visibility: mobileOpen ? 'hidden' : 'visible',
          minHeight: 'calc(48px + env(safe-area-inset-bottom))',
          pb: 'env(safe-area-inset-bottom)',
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.surface',
          [sidebarRailMediaQuery]: { display: 'none' },
        }}
      >
        <IconButton
          ref={openButtonRef}
          sx={{ justifySelf: 'start' }}
          aria-label={menuLabel}
          aria-controls="sidebar-navigation"
          aria-expanded={mobileOpen}
          color="neutral"
          variant="plain"
          size="lg"
          onClick={() => setMobileOpen(true)}
        >
          <MenuIcon />
        </IconButton>
        {brand}
        <Box sx={{ display: 'flex', justifySelf: 'end' }}>
          <IconButton {...searchButtonProps} color="neutral" variant="plain" size="lg">
            <SearchIcon />
          </IconButton>
          <IconButton
            component={Link}
            to="/dashboard"
            aria-label={homeLabel}
            color="neutral"
            variant="plain"
            size="lg"
            onClick={handleNavigate}
          >
            <HouseIcon />
          </IconButton>
        </Box>
      </Box>
      <Box
        component="button"
        type="button"
        aria-label={intl.formatMessage({ id: 'sidebar.close' })}
        inert={!mobileOpen}
        sx={{
          zIndex: 999,
          p: 0,
          border: 0,
          position: 'fixed',
          inset: 0,
          display: 'block',
          backgroundColor: 'background.backdrop',
          opacity: mobileOpen ? 1 : 0,
          transition: 'opacity 0.3s ease',
          [sidebarRailMediaQuery]: { display: 'none' },
        }}
        onClick={() => closeMobileSidebar(true)}
      />
      <Sheet
        component="nav"
        id="sidebar-navigation"
        aria-label={navigationLabel}
        sx={{
          zIndex: 1000,
          position: 'fixed',
          top: 0,
          left: 0,
          width: 'min(280px, calc(100vw - 48px))',
          height: '100dvh',
          p: isCollapsed ? 1 : 2,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexShrink: 0,
          gap: 2,
          '& .MuiListItemButton-root': { border: 0 },
          ...(!isDesktop && {
            pb: 'max(16px, env(safe-area-inset-bottom))',
            '& .MuiList-root': { '--ListItem-minHeight': '44px' },
            '& .MuiIconButton-root': { '--IconButton-size': '44px' },
          }),
          overflowX: 'hidden',
          overflowY: 'auto',
          borderRight: '1px solid',
          borderColor: 'divider',
          transform: mobileOpen ? 'translateX(0)' : 'translateX(-100%)',
          visibility: mobileOpen ? 'visible' : 'hidden',
          transition: 'transform 0.3s ease, width 0.25s ease, padding 0.25s ease',
          [sidebarRailMediaQuery]: {
            position: 'sticky',
            width: isCollapsed ? '72px' : isLarge ? '240px' : '220px',
            transform: 'none',
            visibility: 'visible',
          },
        }}
      >
        <Box>
          <List component="div" size="sm" sx={{ p: 0, pt: isCollapsed ? 1 : 0, gap: 0.5, mb: 2 }}>
            <ListItem
              sx={{
                justifyContent: isCollapsed ? 'center' : 'space-between',
                py: 0,
                pr: 0,
                pl: isCollapsed ? 0 : undefined,
              }}
            >
              <Tooltip title={isCollapsed ? 'Chaos Mesh' : ''} placement="right">
                <NavLink
                  ref={logoLinkRef}
                  to="dashboard"
                  aria-label={dashboardLabel}
                  onClick={handleNavigate}
                  style={{
                    display: 'inline-flex',
                    alignSelf: 'stretch',
                    alignItems: 'center',
                    flexShrink: 0,
                    textDecoration: 'none',
                  }}
                >
                  {isCollapsed ? <img src={miniLogo} alt="Chaos Mesh" width={24} height={24} /> : brand}
                </NavLink>
              </Tooltip>
              {isDesktop && !isCollapsed && collapseToggle}
            </ListItem>
            {isCollapsed && collapseToggle}
          </List>

          {isDesktop && (
            <Tooltip title={isCollapsed ? `${searchLabel}  ${searchShortcut}` : ''} placement="right">
              <Button
                {...searchButtonProps}
                fullWidth
                size="sm"
                variant={isCollapsed ? 'plain' : 'outlined'}
                color="neutral"
                sx={{
                  mb: 1,
                  px: 1,
                  gap: 1,
                  minHeight: 36,
                  color: 'text.secondary',
                  justifyContent: isCollapsed ? 'center' : 'flex-start',
                  ...(!isCollapsed && { bgcolor: 'background.level1', borderColor: 'divider' }),
                }}
              >
                <SearchIcon size={18} />
                {!isCollapsed && (
                  <>
                    {searchLabel}
                    <Typography
                      component="kbd"
                      level="body-xs"
                      aria-hidden
                      sx={{
                        ml: 'auto',
                        px: 0.75,
                        py: 0.125,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 'xs',
                        bgcolor: 'background.surface',
                      }}
                    >
                      {searchShortcut}
                    </Typography>
                  </>
                )}
              </Button>
            </Tooltip>
          )}
          <NavGroup collapsed={isCollapsed} title="sidebar.insights" items={insights} onNavigate={handleNavigate} />
          <NavGroup collapsed={isCollapsed} title="sidebar.resources" items={resources} onNavigate={handleNavigate} />
          <NavGroup collapsed={isCollapsed} title="sidebar.library" items={library} onNavigate={handleNavigate} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: isCollapsed ? 1 : 2 }}>
          <NavGroup collapsed={isCollapsed} items={preferences} onNavigate={handleNavigate}>
            {ready && config && <NamespacePicker config={config} collapsed={isCollapsed} />}
          </NavGroup>
          {securityMode && sessionName && (
            <Box>
              <Divider sx={{ mb: 1 }} />
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  flexDirection: isCollapsed ? 'column' : 'row',
                  gap: isCollapsed ? 0.5 : 1,
                }}
              >
                <Tooltip title={isCollapsed ? accountLabel : ''} placement="right">
                  <ListItemButton
                    component={Link}
                    to="/auth"
                    aria-label={isCollapsed ? accountLabel : undefined}
                    onClick={handleNavigate}
                    sx={{
                      borderRadius: 'sm',
                      flex: isCollapsed ? '0 0 auto' : 1,
                      gap: 1,
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      minHeight: isDesktop ? 32 : 44,
                      minWidth: 0,
                      px: 1,
                    }}
                  >
                    {isGoogleSession ? (
                      <GoogleIcon variant="mono" width={18} height={18} aria-hidden />
                    ) : (
                      <CircleUserRoundIcon size={18} />
                    )}
                    {!isCollapsed && (
                      <Typography level="title-sm" noWrap title={sessionName} sx={{ minWidth: 0 }}>
                        {sessionName}
                      </Typography>
                    )}
                  </ListItemButton>
                </Tooltip>
                <Tooltip title={logoutLabel} placement="right">
                  <IconButton
                    type="button"
                    size="sm"
                    variant="plain"
                    color="neutral"
                    aria-label={logoutLabel}
                    onClick={handleLogout}
                    sx={{
                      flexShrink: 0,
                      '& svg': { fontSize: 18 },
                      '@media (hover: hover)': {
                        '&:hover': { color: 'danger.plainColor', bgcolor: 'danger.plainHoverBg' },
                      },
                    }}
                  >
                    <LogOutIcon />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
          )}
        </Box>
      </Sheet>
      <GlobalSearch open={searchOpen} ready={ready} onClose={() => setSearchLocation(undefined)} />
    </>
  )
}
