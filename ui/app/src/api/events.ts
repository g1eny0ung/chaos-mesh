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
import { useGetEvents, useGetEventsPage } from '@/openapi'
import type { EventPageResponse, GetEventsPageParams, GetEventsPageSort } from '@/openapi/index.schemas'
import { keepPreviousData } from '@tanstack/react-query'

import { resourceDetailRefetchInterval, resourceQueryOptions } from './queryUtils'

export function useResourceEvents(
  resource: { uid?: string; namespace?: string } | undefined,
  { refresh = false } = {},
) {
  const { uid, namespace } = resource ?? {}
  return useGetEvents(
    {
      limit: 999,
      object_id: uid ? [uid] : undefined,
      namespace: namespace ? [namespace] : undefined,
      sort: 'created_at',
    },
    {
      query: {
        ...resourceQueryOptions.query,
        enabled: !!uid && !!namespace,
        refetchInterval: refresh ? resourceDetailRefetchInterval : undefined,
      },
    },
  )
}

export type EventSort = Exclude<GetEventsPageSort, 'id'>

export type EventPageFilters = Pick<GetEventsPageParams, 'namespace' | 'kind' | 'name' | 'object_id' | 'start' | 'end'>

export type EventPageParams = EventPageFilters &
  Required<Pick<GetEventsPageParams, 'page' | 'limit' | 'order'>> & { sort: EventSort }

export type EventPage = EventPageResponse & Required<Pick<EventPageResponse, 'total' | 'total_pages'>>

export function useEventPage(params: EventPageParams) {
  return useGetEventsPage(
    { ...params, include_total: true },
    {
      query: {
        ...resourceQueryOptions.query,
        placeholderData: keepPreviousData,
        select: (page): EventPage => {
          const { total, total_pages } = page
          if (total === undefined || total_pages === undefined) {
            throw new Error('Event page response is missing totals')
          }
          return { ...page, total, total_pages }
        },
      },
    },
  )
}
