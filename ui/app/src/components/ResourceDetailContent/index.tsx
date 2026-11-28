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
import type { CoreEvent, CoreKubeObjectDesc } from '@/openapi/index.schemas'
import { Box, Stack, Typography } from '@mui/joy'
import { dump } from 'js-yaml'
import { type ReactNode, Suspense, lazy, useRef } from 'react'

import EventsTimeline from '@/components/EventsTimeline'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'
import YAMLActions from '@/components/YAMLEditor/Actions'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

interface ResourceDetailContentProps {
  information: ReactNode
  events?: CoreEvent[]
  definition?: CoreKubeObjectDesc
  name?: string
  archived?: boolean
}

export default function ResourceDetailContent({
  information,
  events,
  definition,
  name,
  archived,
}: ResourceDetailContentProps) {
  const editor = useRef<YAMLEditorHandle>(null)
  const yaml = definition && dump(definition)
  const headingRowSx = {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 1,
    minHeight: yaml !== undefined ? '2rem' : undefined,
  }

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
          <Stack direction="row" sx={headingRowSx}>
            <Typography component="h2" level="title-md" fontWeight="lg">
              <T id="events.title" />
            </Typography>
          </Stack>
          {events?.length ? (
            <EventsTimeline events={events} />
          ) : (
            <Typography level="body-sm" color="neutral">
              <T id="events.notFound" />
            </Typography>
          )}
        </PanelCard>

        {yaml !== undefined && (
          <PanelCard>
            <Stack direction="row" sx={headingRowSx}>
              <Typography component="h2" level="title-md" fontWeight="lg">
                <T id="common.definition" /> (YAML)
              </Typography>
              <YAMLActions
                getValue={() => editor.current?.getValue() ?? yaml}
                downloadName={archived ? undefined : (name ?? 'definition')}
              />
            </Stack>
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
