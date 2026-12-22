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
import type { ConfigChaosDashboardConfig } from '@/openapi/index.schemas'
import { Alert, Button, Divider, Link, Stack, Typography } from '@mui/joy'
import GoogleIcon from '@thesvg/react/google'
import { ChevronDownIcon, LogInIcon } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'

import PanelCard from '@/components/PanelCard'
import RBACGenerator from '@/components/RBACGenerator'
import { T } from '@/components/T'
import Token from '@/components/Token'

import logoMini from '@/images/logo-mini.svg'

const loginProviders = [
  {
    setting: 'gcp_security_mode',
    label: 'auth.addToken.googleSignIn',
    href: 'api/auth/gcp/redirect',
    icon: <GoogleIcon variant="mono" width={16} height={16} aria-hidden />,
  },
  {
    setting: 'oidc_security_mode',
    label: 'auth.addToken.oidcSignIn',
    href: 'api/auth/oidc/redirect',
    icon: <LogInIcon size={16} />,
  },
] as const

export default function SignIn({ config }: { config: ConfigChaosDashboardConfig }) {
  const session = useOutletContext<{ retrySession: () => void; sessionFetching: boolean } | null>()
  const [submittingToken, setSubmittingToken] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const setupId = useId()
  const disclosureRef = useRef<HTMLButtonElement>(null)
  const enabledProviders = loginProviders.filter(({ setting }) => config[setting])

  return (
    <PanelCard
      sx={{
        width: '100%',
        maxWidth: expanded ? 1040 : 440,
        flexShrink: 0,
        m: 'auto',
        p: { xs: 2, sm: 3 },
        gap: 2.5,
        '@media (prefers-reduced-motion: no-preference)': { transition: 'max-width 240ms ease-out' },
      }}
      onKeyDown={(event) => {
        if (expanded && event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) {
          event.stopPropagation()
          setExpanded(false)
          disclosureRef.current?.focus()
        }
      }}
    >
      <Typography component="h1" level="h3" startDecorator={<img src={logoMini} alt="" width={28} height={28} />}>
        <T id="auth.addToken.prompt" />
      </Typography>
      {session && (
        <Alert
          color="warning"
          size="sm"
          endDecorator={
            <Button
              color="warning"
              size="sm"
              variant="soft"
              disabled={submittingToken}
              loading={session.sessionFetching}
              onClick={session.retrySession}
            >
              <T id="common.retry" />
            </Button>
          }
        >
          <T id="auth.sessionLoadFailed" />
        </Alert>
      )}
      <RBACGenerator expanded={expanded} setupId={setupId}>
        <Stack spacing={2}>
          {enabledProviders.length > 0 && (
            <>
              <Stack spacing={1}>
                {enabledProviders.map(({ setting, label, href, icon }) => (
                  <Button
                    key={setting}
                    component="a"
                    href={href}
                    size="sm"
                    variant="outlined"
                    color="neutral"
                    startDecorator={icon}
                  >
                    <T id={label} />
                  </Button>
                ))}
              </Stack>
              <Divider sx={{ typography: 'body-sm' }}>
                <T id="auth.addToken.or" />
              </Divider>
            </>
          )}
          <Token disabled={session?.sessionFetching} onSubmittingChange={setSubmittingToken} />
          <Link
            ref={disclosureRef}
            component="button"
            type="button"
            level="body-sm"
            aria-expanded={expanded}
            aria-controls={`${setupId}-options ${setupId}-preview`}
            onClick={() => setExpanded((open) => !open)}
            endDecorator={<ChevronDownIcon size={18} />}
            sx={{
              alignSelf: 'flex-start',
              '& svg': {
                transform: expanded ? 'rotate(180deg)' : undefined,
                '@media (prefers-reduced-motion: no-preference)': { transition: 'transform 200ms ease-out' },
              },
            }}
          >
            <T id="auth.addToken.getToken" />
          </Link>
        </Stack>
      </RBACGenerator>
    </PanelCard>
  )
}
