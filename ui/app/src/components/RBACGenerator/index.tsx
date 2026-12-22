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
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces, useGetCommonRbacConfig } from '@/openapi'
import {
  Box,
  Button,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  Link,
  Option,
  Select,
  Skeleton,
  Stack,
  ToggleButtonGroup,
  Typography,
} from '@mui/joy'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { T } from '@/components/T'

import CopyableCodeBlock from './CopyableCodeBlock'

interface RBACGeneratorProps {
  expanded: boolean
  setupId: string
  children: React.ReactNode
}

const reveal = (open: boolean) => ({
  display: 'grid',
  gridTemplateRows: open ? '1fr' : '0fr',
  opacity: open ? 1 : 0,
  visibility: open ? 'visible' : 'hidden',
  '@media (prefers-reduced-motion: no-preference)': {
    transition: 'grid-template-rows 240ms ease-out, opacity 180ms ease-out, visibility 180ms',
  },
})

const RBACGenerator = ({ expanded, setupId, children }: RBACGeneratorProps) => {
  const intl = useIntl()
  const [options, setOptions] = useState({
    namespace: 'default',
    role: 'viewer',
    clustered: false,
    allowPhysicalMachine: false,
  })
  const { role, clustered, allowPhysicalMachine } = options
  const isManager = role === 'manager'
  const [kubernetesVersion, setKubernetesVersion] = useState<'1.24+' | '<1.24'>('1.24+')
  const useTokenRequest = kubernetesVersion === '1.24+'

  const namespaceQuery = useGetCommonChaosAvailableNamespaces({
    query: { enabled: expanded, staleTime: Stale.DAY },
  })
  const namespaces = namespaceQuery.data ?? []
  const namespace = namespaces.includes(options.namespace) ? options.namespace : namespaces[0]
  const hasScope = clustered || !!namespace
  const configQuery = useGetCommonRbacConfig(
    { namespace: clustered ? '' : namespace, role, allowPhysicalMachine },
    { query: { enabled: expanded && hasScope, staleTime: Infinity, placeholderData: keepPreviousData } },
  )
  const preview = hasScope ? configQuery : namespaceQuery
  const [account, yaml] = Object.entries(configQuery.data ?? {})[0] ?? []
  const loading = preview.isPending || preview.isPlaceholderData
  const ready = hasScope && !!yaml && !loading
  const previewMessage = preview.isError
    ? 'auth.addToken.previewError'
    : loading
      ? 'auth.addToken.previewLoading'
      : hasScope
        ? 'auth.addToken.previewEmpty'
        : 'auth.addToken.noNamespaces'

  const serviceAccountNamespace = clustered ? 'default' : namespace
  const tokenCommand = useTokenRequest
    ? `kubectl -n ${serviceAccountNamespace} create token ${account}`
    : `kubectl describe -n ${serviceAccountNamespace} secrets ${account}`
  const commandPlaceholder = loading ? <Skeleton variant="text" level="body-xs" animation={false} /> : '—'

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'min(100%, 390px) minmax(0, 1fr)' },
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        {children}
        <Box id={`${setupId}-options`} inert={!expanded} sx={reveal(expanded)}>
          <Box sx={{ overflow: 'hidden' }}>
            <Stack spacing={1.5} sx={{ mt: 1.5, p: 1.5, bgcolor: 'background.level1', borderRadius: 'sm' }}>
              <Checkbox
                size="sm"
                label={<T id="auth.addToken.clustered" />}
                checked={clustered}
                onChange={(event) => setOptions({ ...options, clustered: event.target.checked })}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)', columnGap: 1.5 }}>
                <FormControl size="sm" disabled={clustered || !namespace}>
                  <FormLabel>
                    <T id="k8s.namespace" />
                  </FormLabel>
                  <Select
                    value={namespace ?? null}
                    placeholder={<T id={namespaceQuery.isPending ? 'common.loading' : 'common.noOptions'} />}
                    onChange={(_, value) => value && setOptions({ ...options, namespace: value })}
                  >
                    {namespaces.map((ns) => (
                      <Option key={ns} value={ns}>
                        {ns}
                      </Option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="sm">
                  <FormLabel>
                    <T id="auth.addToken.role" />
                  </FormLabel>
                  <Select
                    value={role}
                    onChange={(_, value) =>
                      value && setOptions({ ...options, role: value, allowPhysicalMachine: false })
                    }
                  >
                    <Option value="viewer">
                      <T id="auth.addToken.viewer" />
                    </Option>
                    <Option value="manager">
                      <T id="auth.addToken.manager" />
                    </Option>
                  </Select>
                </FormControl>
                <Box inert={!isManager} sx={{ ...reveal(isManager), gridColumn: '1 / -1' }}>
                  <Box sx={{ minHeight: 0, overflowY: 'clip' }}>
                    <FormControl size="sm" sx={{ mt: 1.5 }}>
                      <Checkbox
                        label={<T id="auth.addToken.allowPhysicalMachine" />}
                        checked={allowPhysicalMachine}
                        onChange={(event) => setOptions({ ...options, allowPhysicalMachine: event.target.checked })}
                        slotProps={{ input: { 'aria-describedby': `${setupId}-physical-machine-help` } }}
                      />
                      <FormHelperText id={`${setupId}-physical-machine-help`}>
                        <T id="auth.addToken.allowPhysicalMachineHelp" />
                      </FormHelperText>
                    </FormControl>
                  </Box>
                </Box>
              </Box>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
              >
                <Typography id={`${setupId}-version`} level="body-sm">
                  <T id="auth.addToken.kubernetesVersion" />
                </Typography>
                <ToggleButtonGroup
                  aria-labelledby={`${setupId}-version`}
                  size="sm"
                  color="primary"
                  sx={{
                    '--Button-minHeight': '1.625rem',
                    '& > button': { px: 1, fontSize: 'var(--joy-fontSize-xs)' },
                  }}
                  value={kubernetesVersion}
                  onChange={(_, version) => {
                    if (version !== null) setKubernetesVersion(version)
                  }}
                >
                  <Button value="1.24+">1.24+</Button>
                  <Button value="<1.24">{'<1.24'}</Button>
                </ToggleButtonGroup>
              </Stack>
            </Stack>
          </Box>
        </Box>
      </Box>
      <Box id={`${setupId}-preview`} inert={!expanded} sx={{ ...reveal(expanded), minWidth: 0 }}>
        <Box sx={{ overflow: 'hidden' }}>
          <Stack
            spacing={1.25}
            sx={{
              minWidth: { md: 300 },
              ml: { md: 3 },
              pl: { md: 3 },
              mt: { xs: 2, md: 0 },
              borderLeft: { md: '1px solid' },
              borderColor: { md: 'divider' },
            }}
          >
            <CopyableCodeBlock
              title="rbac.yaml"
              text={ready ? yaml : undefined}
              placeholderText={preview.isPlaceholderData ? yaml : undefined}
              preview
            >
              <Typography level="body-sm" role={preview.isError ? 'alert' : 'status'}>
                <T id={previewMessage} />
                {preview.isError && (
                  <Link component="button" type="button" onClick={() => void preview.refetch()} sx={{ ml: 1 }}>
                    <T id="common.retry" />
                  </Link>
                )}
              </Typography>
            </CopyableCodeBlock>
            <CopyableCodeBlock
              title={intl.formatMessage({ id: 'auth.addToken.applyConfig' })}
              text={ready ? 'kubectl apply -f rbac.yaml' : undefined}
            >
              {commandPlaceholder}
            </CopyableCodeBlock>
            <CopyableCodeBlock
              title={intl.formatMessage({
                id: useTokenRequest ? 'auth.addToken.createToken' : 'auth.addToken.legacyToken',
              })}
              text={ready ? tokenCommand : undefined}
            >
              {commandPlaceholder}
            </CopyableCodeBlock>
          </Stack>
        </Box>
      </Box>
    </Box>
  )
}

export default RBACGenerator
