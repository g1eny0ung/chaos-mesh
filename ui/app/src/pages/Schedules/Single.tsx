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
import { resourceQueryOptions } from '@/api/queryUtils'
import { useDeleteSchedulesUid, useGetSchedulesUid, usePutSchedulesPauseUid, usePutSchedulesStartUid } from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutlineOutlined'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlineOutlined'
import { Button, Stack } from '@mui/joy'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import ResourceDetailContent from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n from '@/components/T'

const Single = () => {
  const navigate = useNavigate()
  const { uuid } = useParams()

  const intl = useIntl()

  const { setConfirm, setAlert } = useComponentActions()

  const {
    data: schedule,
    isLoading: isLoading1,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetSchedulesUid(uuid!, resourceQueryOptions)
  const events = useEventList(
    { object_id: uuid, limit: 999, namespace: schedule?.namespace },
    { enabled: Boolean(schedule) },
  )
  const loading = isLoading1 || events.isLoading
  const { mutateAsync: deleteSchedules } = useDeleteSchedulesUid({
    mutation: { meta: { permissionErrorToast: 'schedules.archivePermissionDenied' } },
  })
  const { mutateAsync: pauseSchedules } = usePutSchedulesPauseUid()
  const { mutateAsync: startSchedules } = usePutSchedulesStartUid()

  const handleSelect = (action: string) => () => {
    switch (action) {
      case 'archive':
        setConfirm({
          title: `${i18n('archives.single', intl)} ${schedule!.name}`,
          description: i18n('experiments.deleteDesc', intl),
          handle: handleAction('archive'),
        })

        break
      case 'pause':
        setConfirm({
          title: `${i18n('common.pause', intl)} ${schedule!.name}`,
          description: i18n('experiments.pauseDesc', intl),
          handle: handleAction('pause'),
        })

        break
      case 'start':
        setConfirm({
          title: `${i18n('common.start', intl)} ${schedule!.name}`,
          description: i18n('experiments.startDesc', intl),
          handle: handleAction('start'),
        })

        break
    }
  }

  const handleAction = (action: string) => () => {
    let actionFunc

    switch (action) {
      case 'archive':
        actionFunc = deleteSchedules

        break
      case 'pause':
        actionFunc = pauseSchedules

        break
      case 'start':
        actionFunc = startSchedules

        break
      default:
        break
    }

    if (actionFunc) {
      actionFunc({ uid: uuid! })
        .then(() => {
          setAlert({
            type: 'success',
            message: i18n(`confirm.success.${action}`, intl),
          })

          if (action === 'archive') {
            navigate('/schedules')
          }

          if (action === 'pause' || action === 'start') {
            refetch()
          }
        })
        .catch(console.error)
    }
  }

  return (
    <>
      <HeadTitle title={`${i18n('schedules.single', intl)}${schedule?.name ? ` ${schedule.name}` : ''}`} />
      {loading ? (
        <LoadingOverlay />
      ) : isError && !schedule ? (
        <LoadErrorAlert
          error={error}
          message={i18n('schedules.loadFailed', intl)}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <Stack
          spacing={2}
          sx={{
            transformOrigin: '0 0',
            '@media (prefers-reduced-motion: no-preference)': { animation: 'schedule-content-in 300ms ease-out' },
            '@keyframes schedule-content-in': {
              from: { opacity: 0, transform: 'scale(0.9)' },
              to: { opacity: 1, transform: 'scale(1)' },
            },
          }}
        >
          <ResourceDetailHeader
            kind="Schedule"
            title={schedule?.name ?? i18n('schedules.single', intl)}
            status={schedule ? (schedule.status ?? 'unknown') : undefined}
          >
            {schedule?.status === 'paused' && (
              <Button
                size="sm"
                color="primary"
                startDecorator={<PlayCircleOutlineIcon sx={{ fontSize: 16 }} />}
                onClick={handleSelect('start')}
              >
                {i18n('common.start')}
              </Button>
            )}
            {schedule?.status === 'running' && (
              <Button
                size="sm"
                variant="soft"
                color="neutral"
                startDecorator={<PauseCircleOutlineIcon sx={{ fontSize: 16 }} />}
                onClick={handleSelect('pause')}
              >
                {i18n('common.pause')}
              </Button>
            )}
            <Button
              size="sm"
              variant="soft"
              color="neutral"
              disabled={!schedule}
              startDecorator={<ArchiveOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={handleSelect('archive')}
            >
              {i18n('archives.single')}
            </Button>
          </ResourceDetailHeader>

          <ResourceDetailContent
            key={uuid}
            information={schedule && <ResourceOverview type="schedule" resource={schedule} />}
            eventsQuery={events}
            definition={schedule?.kube_object}
            name={schedule?.name}
          />
        </Stack>
      )}
    </>
  )
}

export default Single
