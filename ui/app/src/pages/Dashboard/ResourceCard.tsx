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
import { Avatar, Box, Link, Tooltip, Typography } from '@mui/joy'
import { ChevronRightIcon, CircleAlertIcon, InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'
import { Link as RouterLink } from 'react-router'

import PanelCard from '@/components/PanelCard'
import { type Resource, type Status, statusInfo, statusOptions } from '@/components/StatusLabel/status'

export const compactCards = '@container (max-width: 46rem)'

interface ResourceCardProps {
  resource: Resource
  icon: ReactNode
  rows?: { status?: Status }[]
  denied: boolean
  failed: boolean
}

export default function ResourceCard({ resource, icon, rows, denied, failed }: ResourceCardProps) {
  const intl = useIntl()
  const title = intl.formatMessage({ id: `${resource}.title` })
  const loadError = intl.formatMessage({ id: `${resource}.loadFailed` })
  const path = `/${resource}`
  const counts: Partial<Record<Status, number>> = {}
  for (const { status = 'unknown' } of rows ?? []) {
    counts[status] = (counts[status] ?? 0) + 1
  }

  return (
    <PanelCard
      sx={{
        gap: 1,
        minWidth: 0,
        fontVariantNumeric: 'tabular-nums',
        [compactCards]: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          py: 1,
          px: 1.5,
        },
      }}
    >
      <Typography
        component="h2"
        level="title-lg"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          position: 'relative',
          flexWrap: 'wrap',
          minWidth: 0,
          '@container (max-width: 52rem)': { fontSize: 'md', gap: 0.75 },
        }}
      >
        <Avatar
          component="span"
          variant="soft"
          color="primary"
          sx={{ '--Avatar-size': '2em', fontSize: 'inherit', borderRadius: 'md' }}
        >
          {icon}
        </Avatar>
        {rows ? (
          <Link
            component={RouterLink}
            to={path}
            overlay
            color="neutral"
            textColor="text.primary"
            aria-label={`${title} ${intl.formatNumber(rows.length)}`}
          >
            {title}
          </Link>
        ) : (
          title
        )}
        <Box
          component="span"
          sx={{ ml: 'auto', display: 'inline-flex', alignItems: 'center', '--Icon-fontSize': '1em' }}
        >
          {rows ? (
            <>
              {intl.formatNumber(rows.length)}
              <ChevronRightIcon color="var(--joy-palette-text-tertiary)" />
            </>
          ) : denied ? (
            '—'
          ) : failed ? (
            <Tooltip title={loadError}>
              <CircleAlertIcon role="img" aria-label={loadError} color="var(--joy-palette-danger-500)" />
            </Tooltip>
          ) : (
            '…'
          )}
        </Box>
      </Typography>
      {!!rows?.length && (
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '2px 12px' }}>
          {statusOptions(resource, !!counts.unknown).map((status) => {
            const count = counts[status]
            if (!count) return null
            const { Icon, color, id } = statusInfo(status, resource === 'schedules')
            const all = count === rows.length
            const label = intl.formatMessage({
              id: all && count > 1 && status === 'finished' ? 'dashboard.allCompleted' : id,
            })

            return (
              <Link
                key={status}
                component={RouterLink}
                to={`${path}?status=${status}`}
                level="body-sm"
                color={color}
                aria-label={intl.formatMessage(
                  { id: 'dashboard.statusLink' },
                  { resource: title, status: label, count },
                )}
                sx={{ gap: 0.5, minHeight: 28, whiteSpace: 'nowrap' }}
              >
                <Icon size={16} />
                {label}
                {!all && <strong>{intl.formatNumber(count)}</strong>}
              </Link>
            )
          })}
        </Box>
      )}
      {resource === 'experiments' && rows && (
        <Typography
          level="body-xs"
          color="neutral"
          startDecorator={<InfoIcon />}
          sx={{ width: '100%', alignItems: 'flex-start' }}
        >
          {intl.formatMessage({ id: 'dashboard.experimentCountHint' })}
        </Typography>
      )}
    </PanelCard>
  )
}
