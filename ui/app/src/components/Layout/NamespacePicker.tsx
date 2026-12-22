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
import { useNamespace, useSwitchNamespace } from '@/api/namespace'
import { useGetCommonQueryNamespaces } from '@/openapi'
import type { ConfigChaosDashboardConfig } from '@/openapi/index.schemas'
import { Box, ListItem, Option, Select, Tooltip, Typography } from '@mui/joy'
import { LayersIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

export default function NamespacePicker({
  config,
  collapsed,
}: {
  config: ConfigChaosDashboardConfig
  collapsed: boolean
}) {
  const intl = useIntl()
  const namespace = useNamespace()
  const switchNamespace = useSwitchNamespace()
  const fixed = config.cluster_mode === false
  const { data: scope } = useGetCommonQueryNamespaces({ query: { enabled: false } })

  const label = intl.formatMessage({ id: 'k8s.namespace' })
  const allLabel = intl.formatMessage({ id: 'k8s.allNamespaces' })
  const displayValue = fixed ? (config.target_namespace ?? '—') : (namespace ?? allLabel)
  const accessibleName = intl.formatMessage({ id: 'sidebar.namespaceScope' }, { namespace: displayValue })
  const content = (
    <>
      <LayersIcon size={18} />
      {!collapsed && (
        <Box component="span" sx={{ display: 'grid', minWidth: 0, textAlign: 'start' }}>
          <Typography component="span" level="title-sm">
            {label}
          </Typography>
          <Typography component="span" level="body-xs" noWrap title={displayValue}>
            {displayValue}
          </Typography>
        </Box>
      )}
    </>
  )

  return (
    <ListItem sx={{ p: 0 }}>
      {fixed ? (
        <Tooltip title={collapsed ? accessibleName : ''} placement="right">
          <Box
            role={collapsed ? 'img' : undefined}
            tabIndex={collapsed ? 0 : undefined}
            aria-label={collapsed ? accessibleName : undefined}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              width: '100%',
              px: 1,
              py: 0.5,
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}
          >
            {content}
          </Box>
        </Tooltip>
      ) : (
        <Select
          size="sm"
          variant="plain"
          aria-label={accessibleName}
          title={collapsed ? accessibleName : undefined}
          value={namespace ?? 'All'}
          onChange={(_, value) => switchNamespace(value)}
          indicator={collapsed ? null : undefined}
          renderValue={() => content}
          placeholder={content}
          sx={{
            width: '100%',
            minHeight: 'var(--ListItem-minHeight)',
            paddingInlineEnd: collapsed ? undefined : 0,
          }}
          slotProps={{
            button: { sx: { gap: 1, justifyContent: collapsed ? 'center' : 'flex-start' } },
            indicator: { sx: { width: 'var(--Select-minHeight)', justifyContent: 'center', mx: 0 } },
            listbox: {
              placement: 'top-start',
              sx: { minWidth: '12rem' },
              onKeyDown: (event) => {
                if (event.key === 'Escape') event.stopPropagation()
              },
            },
          }}
        >
          {scope?.all && <Option value="All">{allLabel}</Option>}
          {scope?.namespaces.map((namespace) => (
            <Option key={namespace} value={namespace}>
              {namespace}
            </Option>
          ))}
        </Select>
      )}
    </ListItem>
  )
}
