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
import { useEventList } from '@/api/events'
import { useNamespace } from '@/api/namespace'
import { resourceQueryOptions } from '@/api/queryUtils'
import { useGetExperiments, useGetSchedules, useGetWorkflows } from '@/openapi'
import { getTutorialCardVisibility, setTutorialCardVisibility } from '@/utils/tutorial'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import ScheduleIcon from '@mui/icons-material/Schedule'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import { Box, CardContent, Grid, Typography } from '@mui/joy'
import _ from 'lodash'
import { type ReactNode, useState } from 'react'

import EventsTimeline from '@/components/EventsTimeline'
import { sidebarRailBreakpoint } from '@/components/Layout/breakpoints'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'
import StatusLabel from '@/components/StatusLabel'
import i18n from '@/components/T'

import ActivityTimeline from './ActivityTimeline'
import TotalStatus from './TotalStatus'
import Welcome from './Welcome'
import useDashboardTour from './useDashboardTour'

const NumCard: React.FC<{
  icon: ReactNode
  title: ReactNode
  num?: number
  status?: [string, number]
  compact?: boolean
}> = ({ icon, title, num, status, compact }) => (
  <PanelCard sx={compact ? { flexDirection: { lg: 'row' }, alignItems: { lg: 'center' } } : undefined}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          flex: '0 0 auto',
          p: 1,
          bgcolor: 'primary.softBg',
          color: 'primary.softColor',
          fontSize: 'xl',
          borderRadius: 6,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, minWidth: 0 }}>
        <Typography level="h2" component="div" sx={{ fontSize: 'lg' }}>
          {title}
        </Typography>
        {status && <StatusLabel status={status} />}
      </Box>
    </Box>
    <CardContent
      orientation="horizontal"
      sx={{
        justifyContent: 'space-between',
        alignItems: 'center',
        mt: { xs: 3, lg: compact ? 0 : 3 },
        ...(compact && { flex: { lg: '0 0 auto' }, marginInlineStart: { lg: 'auto' } }),
      }}
    >
      <Typography level="h3" component="div" sx={{ ml: 0.5 }}>
        {num && num > 0 ? num : '--'}
      </Typography>
    </CardContent>
  </PanelCard>
)

export default function Dashboard() {
  const { startTour, closeIcon } = useDashboardTour()
  const [showTutorial, setShowTutorial] = useState(getTutorialCardVisibility)
  const namespace = useNamespace()
  const experimentQuery = useGetExperiments({ namespace }, resourceQueryOptions)
  const scheduleQuery = useGetSchedules({ namespace }, resourceQueryOptions)
  const workflowQuery = useGetWorkflows({ namespace }, resourceQueryOptions)
  const { data: experiments } = experimentQuery
  const { data: schedules } = scheduleQuery
  const { data: workflows } = workflowQuery
  const {
    data: events,
    isPending: eventsPending,
    isError: eventsFailed,
    error: eventsError,
    isFetching: eventsFetching,
    refetch: refetchEvents,
  } = useEventList({ limit: 50, namespace })

  const dismissTutorial = () => {
    setTutorialCardVisibility(false)
    setShowTutorial(false)
  }

  const calculateStatus = (data?: { status?: string }[]): [string, number] | undefined => {
    if (!data) {
      return undefined
    }

    const grouped = _.groupBy(data, 'status')

    if (grouped['running']?.length > 0) {
      return ['running', grouped['running'].length]
    } else if (grouped['paused']?.length > 0) {
      return ['paused', grouped['paused'].length]
    } else {
      return undefined
    }
  }

  return (
    <>
      {closeIcon}
      <Grid container spacing={3}>
        {showTutorial && (
          <Grid xs={12} lg={8} sx={{ display: 'none', [`@media ${sidebarRailBreakpoint}`]: { display: 'flex' } }}>
            <Welcome onStartTour={startTour} onDismiss={dismissTutorial} />
          </Grid>
        )}
        <Grid
          xs={12}
          lg={showTutorial ? 4 : 12}
          xl={showTutorial ? 4 : 9}
          sx={{
            display: 'grid',
            columnGap: 3,
            rowGap: { xs: 3, lg: showTutorial ? 2 : 3 },
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
              lg: showTutorial ? 'minmax(0, 1fr)' : 'repeat(3, minmax(0, 1fr))',
            },
          }}
        >
          <NumCard
            title={i18n('workflows.title')}
            num={workflows?.length}
            icon={<AccountTreeOutlinedIcon />}
            compact={showTutorial}
          />
          <NumCard
            title={i18n('schedules.title')}
            num={schedules?.length}
            icon={<ScheduleIcon />}
            status={calculateStatus(schedules)}
            compact={showTutorial}
          />
          <NumCard
            title={i18n('experiments.title')}
            num={experiments?.length}
            icon={<ScienceOutlinedIcon />}
            compact={showTutorial}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid xs={12}>
          <ActivityTimeline
            experiments={experiments}
            schedules={schedules}
            workflows={workflows}
            resourcesPending={experimentQuery.isPending || scheduleQuery.isPending || workflowQuery.isPending}
            resourceErrors={[experimentQuery.error, scheduleQuery.error, workflowQuery.error].filter(
              (error) => error !== null,
            )}
            refreshResources={() => {
              void experimentQuery.refetch()
              void scheduleQuery.refetch()
              void workflowQuery.refetch()
            }}
          />
        </Grid>
        <Grid xs={12} md={6} xl={4}>
          <PanelCard sx={{ my: 1.5 }}>
            <Typography
              level="h2"
              sx={{
                fontSize: 'lg',
              }}
            >
              {i18n('dashboard.totalStatus')}
            </Typography>
            <TotalStatus height={300} />
          </PanelCard>
        </Grid>
        <Grid xs={12} md={6} xl={5}>
          <PanelCard sx={{ my: 1.5 }}>
            <Typography
              level="h2"
              sx={{
                fontSize: 'lg',
              }}
            >
              {i18n('dashboard.recentEvents')}
            </Typography>
            <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1.5, height: 300 }}>
              {eventsFailed && (
                <LoadErrorAlert
                  error={eventsError}
                  message={i18n('events.loadFailed')}
                  onRetry={() => void refetchEvents()}
                  retrying={eventsFetching}
                  sx={{ flexShrink: 0 }}
                />
              )}
              {eventsPending ? (
                <LoadingOverlay contained />
              ) : (
                (!eventsFailed || !!events?.length) && <EventsTimeline events={events} />
              )}
            </Box>
          </PanelCard>
        </Grid>
      </Grid>
    </>
  )
}
