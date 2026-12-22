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
import { resourceQueryOptions } from '@/api/queryUtils'
import { useReadAccess } from '@/api/readAccess'
import { useGetExperiments, useGetSchedules, useGetWorkflows } from '@/openapi'
import { getTutorialCardVisibility, setTutorialCardVisibility } from '@/utils/tutorial'
import { Box, Stack, Typography } from '@mui/joy'
import useMediaQuery from '@mui/material/useMediaQuery'
import { ClockIcon, FlaskConicalIcon, WorkflowIcon } from 'lucide-react'
import { useState } from 'react'

import { sidebarRailBreakpoint } from '@/components/Layout/breakpoints'
import ReadError from '@/components/ReadError'
import { T } from '@/components/T'

import ActivityTimeline from './ActivityTimeline'
import ResourceCard, { compactCards } from './ResourceCard'
import Welcome from './Welcome'

export default function Dashboard() {
  const sidebarVisible = useMediaQuery(sidebarRailBreakpoint)
  const [showTutorial, setShowTutorial] = useState(getTutorialCardVisibility)
  const namespace = useNamespace()
  const access = useReadAccess()
  const options = (allowed: boolean) => ({
    query: { ...resourceQueryOptions.query, enabled: allowed && !access.error },
  })
  const experimentQuery = useGetExperiments({ namespace }, options(access.experiment))
  const scheduleQuery = useGetSchedules({ namespace }, options(access.schedule))
  const workflowQuery = useGetWorkflows({ namespace }, options(access.workflow))
  const experiments = access.experiment && !experimentQuery.isError ? experimentQuery.data : undefined
  const schedules = access.schedule && !scheduleQuery.isError ? scheduleQuery.data : undefined
  const workflows = access.workflow && !workflowQuery.isError ? workflowQuery.data : undefined
  const readable = [
    ...(access.experiment ? [experimentQuery] : []),
    ...(access.schedule ? [scheduleQuery] : []),
    ...(access.workflow ? [workflowQuery] : []),
  ]

  if (access.error) return <ReadError error={access.error} />

  const dismissTutorial = () => {
    setTutorialCardVisibility(false)
    setShowTutorial(false)
  }

  return (
    <Stack sx={{ gap: { xs: 1.5, sm: 3 } }}>
      {sidebarVisible && showTutorial && <Welcome onDismiss={dismissTutorial} />}
      <Box className="dashboard-resources" sx={{ containerType: 'inline-size' }}>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            [compactCards]: { gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 },
          }}
        >
          <ResourceCard
            resource="workflows"
            icon={<WorkflowIcon size={20} />}
            rows={workflows}
            denied={access.ready && !access.workflow}
            failed={workflowQuery.isError}
          />
          <ResourceCard
            resource="schedules"
            icon={<ClockIcon size={20} />}
            rows={schedules}
            denied={access.ready && !access.schedule}
            failed={scheduleQuery.isError}
          />
          <ResourceCard
            resource="experiments"
            icon={<FlaskConicalIcon size={20} />}
            rows={experiments}
            denied={access.ready && !access.experiment}
            failed={experimentQuery.isError}
          />
        </Box>
        {access.ready && readable.length < 3 && (
          <Typography level="body-sm" sx={{ mt: 1.25 }}>
            <T id="common.unavailableCounts" />
          </Typography>
        )}
      </Box>
      <ActivityTimeline
        experiments={experiments}
        schedules={schedules}
        workflows={workflows}
        resourcesPending={!access.ready || readable.some((query) => query.isPending)}
        resourceErrors={readable.map((query) => query.error).filter(Boolean)}
        refreshResources={() => {
          for (const query of readable) void query.refetch()
        }}
      />
    </Stack>
  )
}
