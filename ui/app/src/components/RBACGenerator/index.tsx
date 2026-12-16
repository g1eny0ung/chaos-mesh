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
import { useComponentActions } from '@/zustand/component'
import {
  Box,
  Button,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  Option,
  Select,
  Stack,
  ToggleButtonGroup,
  Typography,
} from '@mui/joy'
import copy from 'copy-text-to-clipboard'
import { useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { T } from '@/components/T'

import CopyableCodeBlock from './CopyableCodeBlock'

interface RBACGeneratorProps {
  expanded: boolean
  setupId: string
  children: React.ReactNode
}

const RBACGenerator = ({ expanded, setupId, children }: RBACGeneratorProps) => {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const containerRef = useRef<HTMLDivElement>(null)
  const [options, setOptions] = useState({
    namespace: 'default',
    role: 'viewer',
    clustered: false,
    allowPhysicalMachine: false,
  })
  const { role, clustered, allowPhysicalMachine } = options
  const [kubernetesVersion, setKubernetesVersion] = useState<'1.24+' | '<1.24'>('1.24+')
  const useTokenRequest = kubernetesVersion === '1.24+'

  const { data: namespaces } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: expanded, staleTime: Stale.DAY },
  })
  const availableNamespaces = namespaces?.length ? namespaces : [options.namespace]
  const namespace = availableNamespaces.includes(options.namespace) ? options.namespace : availableNamespaces[0]
  const { data, isPending, isError } = useGetCommonRbacConfig(
    { namespace: clustered ? '' : namespace, role, allowPhysicalMachine },
    { query: { enabled: expanded, staleTime: Infinity } },
  )
  const [account, yaml] = Object.entries(data ?? {})[0] ?? []
  const serviceAccountNamespace = clustered ? 'default' : namespace
  const describeNamespaceArg = clustered ? '' : ` -n ${namespace}`

  const copyCode = (text: string) => {
    const copied = containerRef.current !== null && copy(text, { target: containerRef.current })
    setAlert({
      type: copied ? 'success' : 'error',
      message: intl.formatMessage({ id: copied ? 'common.copied' : 'common.copyFailed' }),
    })
  }

  const reveal = {
    display: 'grid',
    gridTemplateRows: expanded ? '1fr' : '0fr',
    opacity: expanded ? 1 : 0,
    '@media (prefers-reduced-motion: no-preference)': {
      transition: 'grid-template-rows 240ms ease-out, opacity 180ms ease-out',
    },
  }

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'min(100%, 390px) minmax(0, 1fr)' },
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        {children}
        <Box id={`${setupId}-options`} inert={!expanded} sx={reveal}>
          <Box sx={{ overflow: 'hidden' }}>
            <Stack spacing={1.5} sx={{ mt: 1.5, p: 1.5, bgcolor: 'background.level1', borderRadius: 'sm' }}>
              <Checkbox
                size="sm"
                label={<T id="settings.addToken.clustered" />}
                checked={clustered}
                onChange={(event) => setOptions({ ...options, clustered: event.target.checked })}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)', gap: 1.5 }}>
                <FormControl size="sm" disabled={clustered}>
                  <FormLabel>
                    <T id="k8s.namespace" />
                  </FormLabel>
                  <Select
                    value={namespace}
                    onChange={(_, value) => value && setOptions({ ...options, namespace: value })}
                  >
                    {availableNamespaces.map((ns) => (
                      <Option key={ns} value={ns}>
                        {ns}
                      </Option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="sm">
                  <FormLabel>
                    <T id="settings.addToken.role" />
                  </FormLabel>
                  <Select
                    value={role}
                    onChange={(_, value) =>
                      value && setOptions({ ...options, role: value, allowPhysicalMachine: false })
                    }
                  >
                    <Option value="viewer">
                      <T id="settings.addToken.viewer" />
                    </Option>
                    <Option value="manager">
                      <T id="settings.addToken.manager" />
                    </Option>
                  </Select>
                </FormControl>
              </Box>
              {role === 'manager' && (
                <FormControl size="sm">
                  <Checkbox
                    label={<T id="settings.addToken.allowPhysicalMachine" />}
                    checked={allowPhysicalMachine}
                    onChange={(event) => setOptions({ ...options, allowPhysicalMachine: event.target.checked })}
                    slotProps={{ input: { 'aria-describedby': `${setupId}-physical-machine-help` } }}
                  />
                  <FormHelperText id={`${setupId}-physical-machine-help`}>
                    <T id="settings.addToken.allowPhysicalMachineHelp" />
                  </FormHelperText>
                </FormControl>
              )}
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
              >
                <Typography id={`${setupId}-version`} level="body-sm">
                  <T id="settings.addToken.kubernetesVersion" />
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
      <Box id={`${setupId}-preview`} inert={!expanded} sx={{ ...reveal, minWidth: 0 }}>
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
            <CopyableCodeBlock title="rbac.yaml" text={yaml || undefined} onCopy={copyCode} preview>
              <Typography level="body-sm" role={isError ? 'alert' : 'status'}>
                <T
                  id={
                    isError
                      ? 'settings.addToken.previewError'
                      : isPending
                        ? 'settings.addToken.previewLoading'
                        : 'settings.addToken.previewEmpty'
                  }
                />
              </Typography>
            </CopyableCodeBlock>
            {yaml && (
              <>
                <CopyableCodeBlock
                  title={intl.formatMessage({ id: 'settings.addToken.applyConfig' })}
                  text="kubectl apply -f rbac.yaml"
                  onCopy={copyCode}
                />
                <CopyableCodeBlock
                  title={intl.formatMessage({
                    id: useTokenRequest ? 'settings.addToken.createToken' : 'settings.addToken.legacyToken',
                  })}
                  text={
                    useTokenRequest
                      ? `kubectl -n ${serviceAccountNamespace} create token ${account}`
                      : `kubectl describe${describeNamespaceArg} secrets ${account}`
                  }
                  onCopy={copyCode}
                />
              </>
            )}
          </Stack>
        </Box>
      </Box>
    </Box>
  )
}

export default RBACGenerator
