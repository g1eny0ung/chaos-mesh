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
import { isNotFound, resourceQueryOptions } from '@/api/queryUtils'
import { useGetArchivesSchedulesUid, useGetArchivesUid, useGetArchivesWorkflowsUid } from '@/openapi'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import { Box, Button, Link, Stack, Typography } from '@mui/joy'
import fileDownload from 'js-file-download'
import { dump } from 'js-yaml'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import ResourceDetailContent from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n from '@/components/T'

import { getArchiveKind } from './kind'

export default function Single() {
  const { uuid } = useParams()
  const intl = useIntl()
  const [params] = useSearchParams()
  const kind = getArchiveKind(params.get('kind'))

  const experiment = useGetArchivesUid(uuid!, {
    query: { ...resourceQueryOptions.query, enabled: kind === 'experiment' },
  })
  const schedule = useGetArchivesSchedulesUid(uuid!, {
    query: { ...resourceQueryOptions.query, enabled: kind === 'schedule' },
  })
  const workflow = useGetArchivesWorkflowsUid(uuid!, {
    query: { ...resourceQueryOptions.query, enabled: kind === 'workflow' },
  })
  const {
    data: archive,
    isLoading: loadingArchive,
    isError,
    error,
    isFetching,
    refetch,
  } = {
    experiment,
    schedule,
    workflow,
  }[kind]
  const events = useEventList(
    { object_id: uuid, limit: 999, namespace: archive?.namespace },
    { enabled: Boolean(archive) },
  )
  const title = i18n('archives.single', intl)
  const backLink = (
    <Link
      component={RouterLink}
      to={`/archives?kind=${kind}`}
      level="body-sm"
      color="neutral"
      startDecorator={<ArrowBackIcon sx={{ fontSize: 16 }} />}
    >
      {i18n('archives.title', intl)}
    </Link>
  )

  return (
    <>
      <HeadTitle title={archive?.name ? `${title} ${archive.name}` : title} />
      <Stack spacing={2}>
        {archive ? (
          <ResourceDetailHeader
            kind={kind === 'experiment' ? (archive.kind ?? '') : kind === 'schedule' ? 'Schedule' : 'Workflow'}
            title={archive.name ?? title}
            status="archived"
          >
            {backLink}
            {archive.kube_object && (
              <Button
                size="sm"
                variant="soft"
                color="neutral"
                startDecorator={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={() => fileDownload(dump(archive.kube_object), `${archive.name}.yaml`)}
              >
                {i18n('common.download', intl)}
              </Button>
            )}
          </ResourceDetailHeader>
        ) : (
          <Box component="header">{backLink}</Box>
        )}

        {loadingArchive || events.isLoading ? (
          <Box sx={{ position: 'relative', minHeight: 360 }}>
            <LoadingOverlay contained />
          </Box>
        ) : archive ? (
          <ResourceDetailContent
            key={uuid}
            information={<ResourceOverview type={kind} resource={archive} />}
            eventsQuery={events}
            definition={archive.kube_object}
            archived
          />
        ) : isError && !isNotFound(error) ? (
          <LoadErrorAlert
            error={error}
            message={i18n('archives.loadFailed', intl)}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : (
          <NotFound sx={{ minHeight: 360, textAlign: 'center' }}>
            <Typography level="body-sm" color="neutral">
              {i18n('archives.notFound', intl)}
            </Typography>
          </NotFound>
        )}
      </Stack>
    </>
  )
}
