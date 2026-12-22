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
import { useResourceEvents } from '@/api/events'
import { isNotFound, resourceDetailRefetchInterval, resourceQueryOptions } from '@/api/queryUtils'
import { useDeleteSchedulesUid, useGetSchedulesUid, usePutSchedulesPauseUid, usePutSchedulesStartUid } from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import { Alert, Button } from '@mui/joy'
import { ArchiveIcon, CirclePauseIcon, CirclePlayIcon } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import ReadError from '@/components/ReadError'
import ResourceDetailContent, { ResourceDetailPage } from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n, { T } from '@/components/T'

import ScheduleRuns from './ScheduleRuns'

const Single = () => {
  const navigate = useNavigate()
  const { uuid } = useParams()

  const intl = useIntl()

  const { setConfirm, setAlert } = useComponentActions()

  const {
    data: result,
    isPending,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetSchedulesUid(uuid!, {
    query: { ...resourceQueryOptions.query, refetchInterval: resourceDetailRefetchInterval },
  })
  const schedule = isError ? undefined : result
  const events = useResourceEvents(schedule, { refresh: true })
  const { mutateAsync: archive } = useDeleteSchedulesUid({
    mutation: { meta: { permissionErrorToast: 'schedules.archivePermissionDenied' } },
  })
  const { mutateAsync: pause } = usePutSchedulesPauseUid()
  const { mutateAsync: start } = usePutSchedulesStartUid()

  const handleSelect = (action: 'archive' | 'pause' | 'start') => () => {
    const mutate = { archive, pause, start }[action]
    const titleKey = action === 'archive' ? 'archives.single' : `common.${action}`

    setConfirm({
      title: `${i18n(titleKey, intl)} ${schedule!.name}`,
      description: i18n(
        action === 'pause' && schedule!.kind === 'Workflow' ? 'schedules.pauseWorkflow' : `common.${action}Desc`,
        intl,
      ),
      handle: () => {
        mutate({ uid: uuid! })
          .then(() => {
            setAlert({ type: 'success', message: i18n(`confirm.success.${action}`, intl) })
            if (action === 'archive') {
              navigate('/schedules')
            } else {
              refetch()
            }
          })
          .catch(console.error)
      },
    })
  }

  return (
    <>
      <HeadTitle title={`${i18n('schedules.single', intl)}${schedule?.name ? ` ${schedule.name}` : ''}`} />
      {isPending ? (
        <LoadingOverlay />
      ) : isNotFound(error) ? (
        <ReadError error={error} />
      ) : !schedule ? (
        <LoadErrorAlert
          error={error}
          message={i18n('schedules.loadFailed', intl)}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <ResourceDetailPage>
          <ResourceDetailHeader
            kind="Schedule"
            title={schedule.name ?? i18n('schedules.single', intl)}
            status={schedule.status ?? 'unknown'}
          >
            {schedule.status === 'paused' && (
              <Button size="sm" color="primary" startDecorator={<CirclePlayIcon />} onClick={handleSelect('start')}>
                {i18n('common.start')}
              </Button>
            )}
            {schedule.status === 'running' && (
              <Button
                size="sm"
                variant="soft"
                color="neutral"
                startDecorator={<CirclePauseIcon />}
                onClick={handleSelect('pause')}
              >
                {i18n('common.pause')}
              </Button>
            )}
            <Button
              size="sm"
              variant="soft"
              color="neutral"
              startDecorator={<ArchiveIcon />}
              onClick={handleSelect('archive')}
            >
              {i18n('archives.single')}
            </Button>
          </ResourceDetailHeader>

          {schedule.children_forbidden && (
            <Alert color="warning" variant="soft">
              <T
                id="common.childrenDenied"
                values={{ resource: schedule.kind === 'Workflow' ? 'workflows' : schedule.kind?.toLowerCase() }}
              />
            </Alert>
          )}

          <ResourceDetailContent
            key={uuid}
            equalColumns
            information={
              <ResourceOverview type="schedule" resource={schedule}>
                <ScheduleRuns schedule={schedule} />
              </ResourceOverview>
            }
            eventsQuery={events}
            definition={schedule.kube_object}
            name={schedule.name}
          />
        </ResourceDetailPage>
      )}
    </>
  )
}

export default Single
