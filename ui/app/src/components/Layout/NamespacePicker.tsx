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
import { getNamespace } from '@/api/namespace'
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import type { ConfigChaosDashboardConfig } from '@/openapi/index.schemas'
import { useAuthActions, useAuthStore } from '@/zustand/auth'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import { Box, ListItem, Option, Select, Tooltip, Typography } from '@mui/joy'
import { useEffect } from 'react'
import { useIntl } from 'react-intl'

export default function NamespacePicker({
  config,
  collapsed,
}: {
  config: ConfigChaosDashboardConfig
  collapsed: boolean
}) {
  const intl = useIntl()
  const selected = useAuthStore((state) => state.namespace)
  const { setNameSpace } = useAuthActions()
  const fixed = config.cluster_mode === false
  const { data: namespaces, isSuccess } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: !fixed, staleTime: Stale.DAY },
  })

  useEffect(() => {
    if (!fixed && isSuccess && selected !== 'All' && !namespaces.includes(selected)) {
      setNameSpace('All')
    }
  }, [fixed, isSuccess, namespaces, selected, setNameSpace])

  const label = intl.formatMessage({ id: 'k8s.namespace' })
  const allLabel = intl.formatMessage({ id: 'events.filters.allNamespaces' })
  const displayValue = getNamespace(config, selected) ?? (fixed ? '—' : allLabel)
  const accessibleName = intl.formatMessage({ id: 'sidebar.namespaceScope' }, { namespace: displayValue })
  const content = (
    <>
      <LayersOutlinedIcon sx={{ fontSize: 18, flexShrink: 0 }} />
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
    <ListItem sx={{ px: 0 }}>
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
          value={selected}
          onChange={(_, value) => {
            if (value) setNameSpace(value)
          }}
          indicator={collapsed ? null : undefined}
          renderValue={() => content}
          placeholder={content}
          sx={{ width: '100%' }}
          slotProps={{
            button: { sx: { gap: 1, justifyContent: collapsed ? 'center' : 'flex-start' } },
            listbox: {
              placement: 'top-start',
              sx: { minWidth: '12rem' },
              onKeyDown: (event) => {
                if (event.key === 'Escape') event.stopPropagation()
              },
            },
          }}
        >
          <Option value="All">{allLabel}</Option>
          {namespaces?.map((namespace) => (
            <Option key={namespace} value={namespace}>
              {namespace}
            </Option>
          ))}
        </Select>
      )}
    </ListItem>
  )
}
