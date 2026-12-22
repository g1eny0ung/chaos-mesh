/*
 * Copyright 2026 Chaos Mesh Authors.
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
import { isPermissionDenied, resourceQueryOptions } from '@/api/queryUtils'
import { useReadAccess } from '@/api/readAccess'
import {
  getGetArchivesQueryOptions,
  getGetArchivesSchedulesQueryOptions,
  getGetArchivesWorkflowsQueryOptions,
  getGetExperimentsQueryOptions,
  getGetSchedulesQueryOptions,
  getGetWorkflowsQueryOptions,
} from '@/openapi'
import { type UseQueryResult, useQueries } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import type { SearchTerm } from './query'

export type ResourceResult = {
  to: string
  name: string
  namespace: string
  kind: string
  uid: string
  resource: 'experiment' | 'schedule' | 'workflow'
  archived: boolean
}

type Row = Partial<Pick<ResourceResult, 'name' | 'namespace' | 'kind' | 'uid'>> & { schedule_type?: string }

function source(resource: ResourceResult['resource'], archived = false) {
  const prefix = archived ? '/archives/' : '/' + resource + 's/'
  const suffix = archived ? '?kind=' + resource : ''
  return {
    resource,
    matches: (to: string) => to.startsWith(prefix) && to.endsWith(suffix),
    select(rows: Row[]): ResourceResult[] {
      const results: ResourceResult[] = []
      for (const row of rows) {
        if (!row?.uid || !row.name) continue
        const { uid, name, namespace = '', kind, schedule_type } = row
        if (typeof uid !== 'string' || typeof name !== 'string' || typeof namespace !== 'string') continue
        // A live schedule exposes spec.type in kind. An archive stores it separately.
        const type = resource === 'schedule' && archived ? schedule_type : kind
        if (type != null && typeof type !== 'string') continue
        results.push({
          to: prefix + uid + suffix,
          name,
          namespace,
          uid,
          resource,
          archived,
          kind: type || (resource === 'workflow' ? 'Workflow' : resource === 'schedule' ? 'Schedule' : ''),
        })
      }
      return results
    },
  }
}

const sources = [
  { ...source('experiment'), options: getGetExperimentsQueryOptions },
  { ...source('schedule'), options: getGetSchedulesQueryOptions },
  { ...source('workflow'), options: getGetWorkflowsQueryOptions },
  { ...source('experiment', true), options: getGetArchivesQueryOptions },
  { ...source('schedule', true), options: getGetArchivesSchedulesQueryOptions },
  { ...source('workflow', true), options: getGetArchivesWorkflowsQueryOptions },
]

function combine(queries: UseQueryResult<ResourceResult[], unknown>[]) {
  return {
    // Shared list caches can predate a permission change. Wait for the current read.
    rows: queries.flatMap((query) => (query.isSuccess && !query.isFetching ? query.data : [])),
    loading: queries.some((query) => query.isFetching),
    failed: queries.some((query) => query.isError && !isPermissionDenied(query.error)),
    denied: queries.some((query) => isPermissionDenied(query.error)),
  }
}

function rank(value: string, term: string) {
  const lower = value.toLowerCase()
  return lower === term ? 3 : lower.startsWith(term) ? 2 : lower.includes(term) ? 1 : 0
}

function scoreTerm(row: ResourceResult, field: string, term: string) {
  if (field === 'ns') return rank(row.namespace, term)
  if (field === 'kind') return Math.max(rank(row.kind, term), rank(row.resource, term))
  if (field === 'uid') return rank(row.uid, term)
  return Math.max(rank(row.name, term), rank(row.uid, term))
}

function search(rows: ResourceResult[], terms: SearchTerm[], recent: string[]) {
  if (!terms.length) {
    const order = new Map(recent.map((to, index) => [to, index]))
    return rows.filter(({ to }) => order.has(to)).sort((a, b) => order.get(a.to)! - order.get(b.to)!)
  }

  if (terms.some(({ value }) => !value)) return []
  const matches: { row: ResourceResult; score: number }[] = []
  for (const row of rows) {
    let score = 0
    for (const { field, value } of terms) {
      const hit = scoreTerm(row, field, value)
      if (!hit) {
        score = 0
        break
      }
      score += hit
    }
    if (score) matches.push({ row, score })
  }
  return matches.sort((a, b) => b.score - a.score).map(({ row }) => row)
}

export function useResourceSearch(
  terms: SearchTerm[],
  recent: string[],
  ready: boolean,
  namespace: string | undefined,
  exactNamespace?: string,
) {
  // Typing "ns" then ":" temporarily leaves the query without a value. Keep already
  // requested lists mounted until the query is cleared to avoid fetching them twice.
  const [started, setStarted] = useState(false)
  const searchAll = ready && terms.length > 0 && (started || terms.some(({ value }) => value))
  if (searchAll !== started) setStarted(searchAll)

  // Schedules can expose additional kinds beyond the user's list permissions.
  const requested = sources.filter(({ resource, matches }) => {
    if (!ready) return false
    if (!terms.length) return recent.some(matches)
    return searchAll || (resource === 'schedule' && terms.some(({ field }) => field === 'kind'))
  })
  const access = useReadAccess(requested.length > 0)
  const readable = requested.filter(({ resource }) => access.ready && !access.error && access[resource])
  const { rows, loading, failed, denied } = useQueries({
    queries: readable.map(({ options, select }) => {
      const { queryKey, queryFn, retry, retryDelay } = options({ namespace }, resourceQueryOptions)
      return { queryKey, queryFn, retry, retryDelay, select }
    }),
    combine,
  })
  // A known namespace is an exact filter. Fragments still use the normal search ranking.
  const scoped = useMemo(
    () =>
      rows.filter(
        (row) => (!namespace || row.namespace === namespace) && (!exactNamespace || row.namespace === exactNamespace),
      ),
    [rows, namespace, exactNamespace],
  )
  const results = useMemo(() => search(scoped, terms, recent), [scoped, terms, recent])
  const kinds = useMemo(() => {
    const choices = new Set<string>()
    if (!ready || access.error) return []
    if (access.experiment) choices.add('Experiment')
    if (access.schedule) choices.add('Schedule')
    if (access.workflow) choices.add('Workflow')
    for (const kind of access.kinds) if (kind !== 'WorkflowNode') choices.add(kind)
    for (const row of scoped) if (row.kind) choices.add(row.kind)
    return [...choices]
  }, [ready, access.error, access.experiment, access.schedule, access.workflow, access.kinds, scoped])
  const error = requested.length > 0 && access.error
  return {
    results,
    kinds,
    loading: loading || (requested.length > 0 && !access.ready && !error),
    failed: failed || (!!error && !isPermissionDenied(error)),
    denied:
      denied ||
      isPermissionDenied(error) ||
      (requested.length > 0 && access.ready && !error && !readable.length && !kinds.length),
  }
}
