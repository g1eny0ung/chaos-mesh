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
import { isNotFound, resourceQueryOptions } from '@/api/queryUtils'
import {
  getGetArchivesSchedulesUidQueryOptions,
  getGetArchivesUidQueryOptions,
  getGetArchivesWorkflowsUidQueryOptions,
} from '@/openapi'
import { Box, Link, Typography } from '@mui/joy'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeftIcon } from 'lucide-react'
import { useIntl } from 'react-intl'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router'

import HeadTitle from '@/components/HeadTitle'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import ResourceOverview from '@/components/ObjectConfiguration/ResourceOverview'
import ReadError from '@/components/ReadError'
import ResourceDetailContent, { ResourceDetailPage } from '@/components/ResourceDetailContent'
import ResourceDetailHeader from '@/components/ResourceDetailContent/Header'
import i18n from '@/components/T'

import { getArchiveKind } from './kind'

export default function Single() {
  const { uuid } = useParams()
  const intl = useIntl()
  const [params] = useSearchParams()
  const kind = getArchiveKind(params.get('kind'))

  const queryOptions = {
    experiment: getGetArchivesUidQueryOptions,
    schedule: getGetArchivesSchedulesUidQueryOptions,
    workflow: getGetArchivesWorkflowsUidQueryOptions,
  }[kind]
  const {
    data: result,
    isLoading: loadingArchive,
    isError,
    error,
    isFetching,
    refetch,
  } = useQuery(queryOptions(uuid!, resourceQueryOptions))
  const archive = isError ? undefined : result
  const events = useResourceEvents(archive)
  const title = i18n('archives.single', intl)
  const backLink = (
    <Link
      component={RouterLink}
      to={`/archives?kind=${kind}`}
      level="body-sm"
      color="neutral"
      startDecorator={<ArrowLeftIcon size={16} />}
    >
      {i18n('archives.title', intl)}
    </Link>
  )

  return (
    <>
      <HeadTitle title={archive?.name ? `${title} ${archive.name}` : title} />
      <ResourceDetailPage>
        {archive ? (
          <ResourceDetailHeader
            kind={kind === 'experiment' ? (archive.kind ?? '') : kind === 'schedule' ? 'Schedule' : 'Workflow'}
            title={archive.name ?? title}
            status="archived"
          >
            {backLink}
          </ResourceDetailHeader>
        ) : (
          <Box component="header">{backLink}</Box>
        )}

        {loadingArchive ? (
          <Box sx={{ position: 'relative', minHeight: 360 }}>
            <LoadingOverlay contained />
          </Box>
        ) : archive ? (
          <ResourceDetailContent
            key={uuid}
            equalColumns={kind !== 'workflow'}
            information={<ResourceOverview type={kind} resource={archive} />}
            eventsQuery={events}
            definition={archive.kube_object}
            name={archive.name}
            archived
          />
        ) : isNotFound(error) ? (
          <ReadError error={error} />
        ) : isError ? (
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
      </ResourceDetailPage>
    </>
  )
}
