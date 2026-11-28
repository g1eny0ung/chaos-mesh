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
import { useNamespace } from '@/api/namespace'
import { useGetExperimentsState } from '@/openapi'
import { StatusChaosStatus } from '@/openapi/index.schemas'
import { Alert, Box, Button, Stack, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

import LoadingOverlay from '@/components/LoadingOverlay'
import i18n from '@/components/T'

const statuses = [
  { id: StatusChaosStatus.Running, color: 'primary.500' },
  { id: StatusChaosStatus.Injecting, color: 'neutral.400' },
  { id: StatusChaosStatus.Paused, color: 'warning.500' },
  { id: StatusChaosStatus.Finished, color: 'success.500' },
  { id: StatusChaosStatus.Deleting, color: 'neutral.600' },
]

export default function TotalStatus({ height }: { height: number }) {
  const intl = useIntl()
  const namespace = useNamespace()
  const { data, isPending, isFetching, refetch } = useGetExperimentsState({ namespace })
  const counts = statuses.map((status) => ({ ...status, count: data?.[status.id] ?? 0 }))
  const visibleSegments = counts.filter(({ count }) => count > 0)
  const minHeight = { xs: 248, md: height }

  if (!data || visibleSegments.length === 0) {
    return (
      <Box sx={{ minHeight, position: 'relative', display: 'grid', alignItems: 'center' }}>
        {isPending ? (
          <LoadingOverlay contained />
        ) : !data ? (
          <Alert
            color="danger"
            variant="soft"
            endDecorator={
              <Button size="sm" color="danger" variant="soft" disabled={isFetching} onClick={() => void refetch()}>
                {i18n('common.retry', intl)}
              </Button>
            }
          >
            {i18n('dashboard.totalStatusLoadFailed', intl)}
          </Alert>
        ) : (
          <Typography color="neutral" sx={{ textAlign: 'center' }}>
            {i18n('experiments.notFound', intl)}
          </Typography>
        )}
      </Box>
    )
  }

  return (
    <Stack spacing={2} sx={{ minHeight, pt: 1 }}>
      <Box aria-hidden="true" sx={{ display: 'flex', gap: '2px', height: 14, borderRadius: 'sm', overflow: 'hidden' }}>
        {visibleSegments.map(({ id, count, color }) => (
          <Box key={id} sx={{ flex: `${count} 1 0px`, bgcolor: color }} />
        ))}
      </Box>
      <Box component="dl" sx={{ m: 0, '& > div + div': { borderTop: '1px solid', borderColor: 'divider' } }}>
        {counts.map(({ id, count, color }) => (
          <Box
            key={id}
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 1.25 }}
          >
            <Typography
              component="dt"
              level="body-sm"
              startDecorator={
                <Box
                  component="span"
                  aria-hidden="true"
                  sx={{
                    width: 8,
                    height: 8,
                    flexShrink: 0,
                    borderRadius: '50%',
                    bgcolor: count > 0 ? color : 'neutral.softActiveBg',
                  }}
                />
              }
            >
              {i18n(`status.${id}`, intl)}
            </Typography>
            <Typography
              component="dd"
              level="title-sm"
              sx={{ m: 0, color: count > 0 ? 'text.primary' : 'text.tertiary', fontVariantNumeric: 'tabular-nums' }}
            >
              {intl.formatNumber(count)}
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  )
}
