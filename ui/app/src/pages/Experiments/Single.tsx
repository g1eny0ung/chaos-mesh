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
import {
  useDeleteExperimentsUid,
  useGetExperimentsUid,
  usePutExperimentsPauseUid,
  usePutExperimentsStartUid,
} from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import { Alert, Button, Typography } from '@mui/joy'
import { ArchiveIcon, CirclePauseIcon, CirclePlayIcon } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import PanelCard from '@/components/PanelCard'
import ReadError from '@/components/ReadError'
import ResourceDetailContent, { ResourceDetailPage } from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n from '@/components/T'

export default function Single() {
  const navigate = useNavigate()
  const { uuid } = useParams()

  const intl = useIntl()

  const { setConfirm, setAlert } = useComponentActions()

  const {
    data: result,
    isLoading: loading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetExperimentsUid(uuid!, {
    query: { ...resourceQueryOptions.query, refetchInterval: resourceDetailRefetchInterval },
  })
  const experiment = isError ? undefined : result
  const events = useResourceEvents(experiment, { refresh: true })
  const { mutateAsync: archive } = useDeleteExperimentsUid()
  const { mutateAsync: pause } = usePutExperimentsPauseUid()
  const { mutateAsync: start } = usePutExperimentsStartUid()

  const handleSelect = (action: 'archive' | 'pause' | 'start') => () => {
    const mutate = { archive, pause, start }[action]
    const titleKey = action === 'archive' ? 'archives.single' : `common.${action}`

    setConfirm({
      title: `${i18n(titleKey, intl)} ${experiment!.name}`,
      description: i18n(`common.${action}Desc`, intl),
      handle: () => {
        mutate({ uid: uuid! })
          .then(() => {
            setAlert({ type: 'success', message: i18n(`confirm.success.${action}`, intl) })
            if (action === 'archive') {
              navigate('/experiments')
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
      <HeadTitle title={`${i18n('experiments.single', intl)}${experiment?.name ? ` ${experiment.name}` : ''}`} />
      {!loading && experiment && (
        <ResourceDetailPage>
          <ResourceDetailHeader
            kind={experiment.kind ?? ''}
            title={experiment.name ?? i18n('experiments.single', intl)}
            status={experiment.status ?? 'unknown'}
          >
            {experiment.status === 'paused' ? (
              <Button size="sm" color="primary" startDecorator={<CirclePlayIcon />} onClick={handleSelect('start')}>
                {i18n('common.start')}
              </Button>
            ) : experiment.status === 'running' || experiment.status === 'injecting' ? (
              <Button
                size="sm"
                variant="soft"
                color="neutral"
                startDecorator={<CirclePauseIcon />}
                onClick={handleSelect('pause')}
              >
                {i18n('common.pause')}
              </Button>
            ) : null}
            {experiment.status !== 'deleting' && (
              <Button
                size="sm"
                variant="soft"
                color="neutral"
                startDecorator={<ArchiveIcon />}
                onClick={handleSelect('archive')}
              >
                {i18n('archives.single')}
              </Button>
            )}
          </ResourceDetailHeader>

          {experiment.failed_message && (
            <Alert color="danger" variant="soft">
              {i18n('experiments.error')} <b>{experiment.failed_message}</b>
            </Alert>
          )}

          <ResourceDetailContent
            key={uuid}
            equalColumns
            information={<ResourceOverview type="experiment" resource={experiment} />}
            eventsQuery={events}
            definition={experiment.kube_object}
            name={experiment.name}
          />
        </ResourceDetailPage>
      )}

      {!loading &&
        !experiment &&
        (isNotFound(error) ? (
          <ReadError error={error} />
        ) : isError ? (
          <LoadErrorAlert
            error={error}
            message={i18n('experiments.loadFailed', intl)}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : (
          <PanelCard sx={{ flexGrow: 1 }}>
            <NotFound illustrated>
              <Typography>{i18n('experiments.notFound')}</Typography>
            </NotFound>
          </PanelCard>
        ))}

      {loading && <LoadingOverlay />}
    </>
  )
}
