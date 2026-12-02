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
import { isNotFound, resourceDetailRefetchInterval, resourceQueryOptions } from '@/api/queryUtils'
import {
  useDeleteExperimentsUid,
  useGetExperimentsUid,
  usePutExperimentsPauseUid,
  usePutExperimentsStartUid,
} from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutlineOutlined'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlineOutlined'
import { Alert, Box, Button, Stack, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import PanelCard from '@/components/PanelCard'
import ResourceDetailContent from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n from '@/components/T'

const compactIconSx = { fontSize: 16 }

export default function Single() {
  const navigate = useNavigate()
  const { uuid } = useParams()

  const intl = useIntl()

  const { setConfirm, setAlert } = useComponentActions()

  const {
    data: experiment,
    isLoading: isLoading1,
    isSuccess,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetExperimentsUid(uuid!, {
    query: { ...resourceQueryOptions.query, refetchInterval: resourceDetailRefetchInterval },
  })
  const events = useEventList(
    { object_id: uuid, limit: 999, namespace: experiment?.namespace },
    { enabled: isSuccess, refresh: isSuccess },
  )
  const loading = isLoading1 || events.isLoading
  const { mutateAsync: deleteExperiments } = useDeleteExperimentsUid()
  const { mutateAsync: pauseExperiments } = usePutExperimentsPauseUid()
  const { mutateAsync: startExperiments } = usePutExperimentsStartUid()

  const handleSelect = (action: string) => () => {
    switch (action) {
      case 'archive':
        setConfirm({
          title: `${i18n('archives.single', intl)} ${experiment!.name}`,
          description: i18n('experiments.deleteDesc', intl),
          handle: handleAction('archive'),
        })

        break
      case 'pause':
        setConfirm({
          title: `${i18n('common.pause', intl)} ${experiment!.name}`,
          description: i18n('experiments.pauseDesc', intl),
          handle: handleAction('pause'),
        })

        break
      case 'start':
        setConfirm({
          title: `${i18n('common.start', intl)} ${experiment!.name}`,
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
        actionFunc = deleteExperiments

        break
      case 'pause':
        actionFunc = pauseExperiments

        break
      case 'start':
        actionFunc = startExperiments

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
            navigate('/experiments')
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
      <HeadTitle title={`${i18n('experiments.single', intl)}${experiment?.name ? ` ${experiment.name}` : ''}`} />
      {!loading && experiment && (
        <Box
          sx={{
            transformOrigin: '0 0 0',
            animation: 'experiment-content-in 300ms ease-out',
            '@keyframes experiment-content-in': {
              from: { opacity: 0, transform: 'scale(0.9)' },
              to: { opacity: 1, transform: 'scale(1)' },
            },
          }}
        >
          <Stack spacing={2}>
            <ResourceDetailHeader
              kind={experiment.kind ?? ''}
              title={experiment.name ?? i18n('experiments.single', intl)}
              status={experiment.status ?? 'unknown'}
            >
              {experiment.status === 'paused' ? (
                <Button
                  size="sm"
                  color="primary"
                  startDecorator={<PlayCircleOutlineIcon sx={compactIconSx} />}
                  onClick={handleSelect('start')}
                >
                  {i18n('common.start')}
                </Button>
              ) : experiment.status === 'running' || experiment.status === 'injecting' ? (
                <Button
                  size="sm"
                  variant="soft"
                  color="neutral"
                  startDecorator={<PauseCircleOutlineIcon sx={compactIconSx} />}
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
                  startDecorator={<ArchiveOutlinedIcon sx={compactIconSx} />}
                  onClick={handleSelect('archive')}
                >
                  {i18n('archives.single')}
                </Button>
              )}
            </ResourceDetailHeader>

            {experiment?.failed_message && (
              <Alert color="danger" variant="soft">
                An error occurred: <b>{experiment.failed_message}</b>
              </Alert>
            )}

            <ResourceDetailContent
              key={uuid}
              information={<ResourceOverview type="experiment" resource={experiment} />}
              eventsQuery={events}
              definition={experiment.kube_object}
              name={experiment.name}
            />
          </Stack>
        </Box>
      )}

      {!loading &&
        !experiment &&
        (isError && !isNotFound(error) ? (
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
