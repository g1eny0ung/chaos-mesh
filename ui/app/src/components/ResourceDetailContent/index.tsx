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
import type { useResourceEvents } from '@/api/events'
import type { CoreKubeObjectDesc } from '@/openapi/index.schemas'
import { Box, Stack, Typography } from '@mui/joy'
import { dump } from 'js-yaml'
import { BracesIcon, ListIcon } from 'lucide-react'
import { type ReactNode, Suspense, lazy, useMemo, useRef } from 'react'

import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import PanelCard from '@/components/PanelCard'
import { T } from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'
import YAMLActions from '@/components/YAMLEditor/Actions'

import DetailEvents from './DetailEvents'
import SectionHeader from './SectionHeader'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))
const medium = '@container detail (min-width: 43rem)'
export const wideDetail = '@container detail (min-width: 60rem)'
const divider = '1px solid var(--joy-palette-divider)'

export function ResourceDetailPage({ children }: { children: ReactNode }) {
  return (
    <Stack
      sx={{
        container: 'detail / inline-size',
        flex: '1 0 auto',
        gap: { xs: 1.5, sm: 2 },
        // Scaling the page would shift React Flow's measured wire endpoints.
        '@media (prefers-reduced-motion: no-preference)': { animation: 'detail-in 300ms ease-out' },
        '@keyframes detail-in': {
          from: { opacity: 0, transform: 'translateY(8px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
      }}
    >
      {children}
    </Stack>
  )
}

interface ResourceDetailContentProps {
  information: ReactNode
  eventsQuery: Pick<
    ReturnType<typeof useResourceEvents>,
    'data' | 'error' | 'isError' | 'isLoading' | 'isFetching' | 'refetch'
  >
  definition?: CoreKubeObjectDesc
  name?: string
  archived?: boolean
  equalColumns?: boolean
  hideSidebar?: boolean
}

export default function ResourceDetailContent({
  information,
  eventsQuery,
  definition,
  name,
  archived,
  equalColumns,
  hideSidebar,
}: ResourceDetailContentProps) {
  const editor = useRef<YAMLEditorHandle>(null)
  const yaml = useMemo(() => definition && dump(definition), [definition])
  const events = eventsQuery.data
  const sidebarWidth = equalColumns ? '50%' : 'clamp(22.5rem, 34cqi, 26rem)'

  return (
    <PanelCard
      sx={{
        p: 0,
        gap: 0,
        overflow: 'hidden',
        flexShrink: 0,
        [wideDetail]: {
          flex: '1 0 34rem',
          minHeight: 0,
          flexDirection: 'row',
        },
      }}
    >
      <Stack sx={{ minWidth: 0, [wideDetail]: { flex: 1, overflowY: 'auto', scrollbarWidth: 'thin' } }}>
        {information}
      </Stack>
      <Box
        component="aside"
        sx={{
          display: 'grid',
          minWidth: 0,
          gridTemplateColumns: 'minmax(0, 1fr)',
          borderTop: divider,
          [medium]: {
            gridTemplateColumns: yaml ? 'repeat(2, minmax(0, 1fr))' : undefined,
            gridTemplateRows: 'clamp(20rem, 54dvh, 30rem)',
          },
          [wideDetail]: {
            display: hideSidebar ? 'none' : 'grid',
            width: sidebarWidth,
            borderTop: 0,
            borderLeft: divider,
            gridTemplateColumns: 'minmax(0, 1fr)',
            gridTemplateRows: yaml ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)',
          },
        }}
      >
        {yaml && (
          <Stack
            component="section"
            sx={{
              minHeight: 0,
              minWidth: 0,
              px: { xs: 1.5, sm: 2 },
              pt: 1.5,
              pb: 2,
              gap: 1.5,
              height: 'clamp(20rem, 55dvh, 30rem)',
              borderTop: divider,
              [medium]: { height: 'auto', borderTop: 0, borderRight: divider },
              [wideDetail]: { borderRight: 0, borderBottom: divider },
            }}
          >
            <SectionHeader icon={<BracesIcon />} title="YAML">
              <YAMLActions
                compact
                getValue={() => editor.current?.getValue() ?? yaml}
                downloadName={name ?? 'definition'}
              />
            </SectionHeader>
            <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
              <Suspense fallback={<LoadingOverlay contained />}>
                <YAMLEditor ref={editor} data={yaml} readOnly={archived} compact wrapLines />
              </Suspense>
            </Box>
          </Stack>
        )}
        <Stack
          component="section"
          sx={{
            order: -1,
            minWidth: 0,
            minHeight: 0,
            pt: 1.5,
            px: { xs: 1.5, sm: 2 },
            pb: 1,
            maxHeight: 'min(24rem, 50dvh)',
            [medium]: { order: 0, maxHeight: 'none' },
          }}
        >
          <SectionHeader
            icon={<ListIcon />}
            title={<T id="events.title" />}
            count={eventsQuery.isError ? undefined : events?.length}
          />
          <Box
            sx={{
              position: 'relative',
              minHeight: 0,
              overflowY: 'auto',
              scrollbarWidth: 'thin',
              mt: 0.75,
              flex: '1 1 auto',
            }}
          >
            {eventsQuery.isLoading ? (
              <Box sx={{ minHeight: 64 }}>
                <LoadingOverlay contained />
              </Box>
            ) : eventsQuery.isError ? (
              <LoadErrorAlert
                error={eventsQuery.error}
                message={<T id="events.loadFailed" />}
                onRetry={() => void eventsQuery.refetch()}
                retrying={eventsQuery.isFetching}
              />
            ) : events?.length ? (
              <DetailEvents events={events} />
            ) : (
              <Typography level="body-sm" color="neutral" sx={{ pb: 1 }}>
                <T id="events.notFound" />
              </Typography>
            )}
          </Box>
        </Stack>
      </Box>
    </PanelCard>
  )
}
