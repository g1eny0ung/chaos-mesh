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
 */
import type { TypesScheduleDetail } from '@/openapi/index.schemas'
import { Box, Link, Stack, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'
import { Link as RouterLink } from 'react-router'

import ListTimestamp from '@/components/ListTimestamp'
import StatusLabel from '@/components/StatusLabel'
import { statusOptions } from '@/components/StatusLabel/status'
import { T } from '@/components/T'

export default function ScheduleRuns({ schedule }: { schedule: TypesScheduleDetail }) {
  const intl = useIntl()
  const { runs } = schedule
  if (schedule.children_forbidden || !runs) return null

  const resource = schedule.kind === 'Workflow' ? 'workflows' : 'experiments'
  const statuses = statusOptions(resource, true)

  return (
    <Box component="section">
      <Typography component="h2" level="title-md" fontWeight="lg" sx={{ mb: 1 }}>
        <T id="scheduleRuns.title" values={{ count: runs.length }} />
      </Typography>
      {runs.length === 0 ? (
        <Typography level="body-sm">
          <T id="scheduleRuns.empty" />
        </Typography>
      ) : (
        <Stack component="ol" sx={{ p: 0, m: 0, gap: 1.5 }}>
          {runs.map((run) => (
            <Box
              component="li"
              key={run.uid}
              sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 1 }}
            >
              <Box>
                <Link
                  component={RouterLink}
                  to={`/${resource}/${run.uid}`}
                  level="title-sm"
                  underline="hover"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {run.name}
                </Link>
                <Typography level="body-xs" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  <ListTimestamp timestamp={run.created_at} locale={intl.locale} mode="absolute" />
                </Typography>
              </Box>
              <StatusLabel status={statuses.find((status) => status === run.status)} />
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  )
}
