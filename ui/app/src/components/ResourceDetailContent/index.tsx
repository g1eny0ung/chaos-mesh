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
 */
import type { useEventList } from '@/api/events'
import type { CoreKubeObjectDesc } from '@/openapi/index.schemas'
import { Box, Stack, Typography } from '@mui/joy'
import { dump } from 'js-yaml'
import { type ReactNode, Suspense, lazy, useRef } from 'react'

import EventsTimeline from '@/components/EventsTimeline'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'
import YAMLActions from '@/components/YAMLEditor/Actions'

import SectionHeader from './SectionHeader'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

interface ResourceDetailContentProps {
  information: ReactNode
  eventsQuery: Pick<ReturnType<typeof useEventList>, 'data' | 'error' | 'isError' | 'isFetching' | 'refetch'>
  definition?: CoreKubeObjectDesc
  name?: string
  archived?: boolean
}

export default function ResourceDetailContent({
  information,
  eventsQuery,
  definition,
  name,
  archived,
}: ResourceDetailContentProps) {
  const editor = useRef<YAMLEditorHandle>(null)
  const yaml = definition && dump(definition)

  return (
    <Stack spacing={2}>
      {information && <PanelCard>{information}</PanelCard>}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            lg: yaml !== undefined ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
          },
          alignItems: 'stretch',
          gap: 2,
        }}
      >
        <PanelCard
          sx={{
            maxHeight: { xs: 'min(52dvh, 32rem)', lg: yaml !== undefined ? 'none' : undefined },
            contain: { lg: yaml !== undefined ? 'size' : undefined },
          }}
        >
          <SectionHeader title={<T id="events.title" />} compact={yaml === undefined} />
          {eventsQuery.isError ? (
            <LoadErrorAlert
              error={eventsQuery.error}
              message={<T id="events.loadFailed" />}
              onRetry={() => void eventsQuery.refetch()}
              retrying={eventsQuery.isFetching}
            />
          ) : eventsQuery.data?.length ? (
            <EventsTimeline events={eventsQuery.data} />
          ) : (
            <Typography level="body-sm" color="neutral">
              <T id="events.notFound" />
            </Typography>
          )}
        </PanelCard>

        {yaml !== undefined && (
          <PanelCard>
            <SectionHeader
              title={
                <>
                  <T id="common.definition" /> (YAML)
                </>
              }
            >
              <YAMLActions
                getValue={() => editor.current?.getValue() ?? yaml}
                downloadName={archived ? undefined : (name ?? 'definition')}
              />
            </SectionHeader>
            <Box sx={{ height: 'clamp(18rem, 55dvh, 36rem)', position: 'relative' }}>
              <Suspense fallback={<LoadingOverlay contained />}>
                <YAMLEditor ref={editor} data={yaml} readOnly={archived} />
              </Suspense>
            </Box>
          </PanelCard>
        )}
      </Box>
    </Stack>
  )
}
