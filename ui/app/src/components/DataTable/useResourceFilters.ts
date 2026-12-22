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
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { type Resource, type Status, statusOptions } from '@/components/StatusLabel/status'

import filterByName from './filterByName'
import useRowSelection from './useRowSelection'

export default function useResourceFilters<T extends { uid?: string; kind?: string; name?: string; status?: Status }>(
  resource: Resource,
  rows: T[],
) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [params, setParams] = useSearchParams()
  const requested = params.get('status')
  const { kinds, hasUnknown } = useMemo(() => {
    if (resource === 'workflows') return { kinds: undefined, hasUnknown: true }

    const kinds = new Set<string>()
    let hasUnknown = false
    for (const row of rows) {
      if (row.kind) kinds.add(row.kind)
      if (!row.status || row.status === 'unknown') hasUnknown = true
    }
    if (kind !== 'all') kinds.add(kind)
    return { kinds: [...kinds], hasUnknown }
  }, [resource, rows, kind])

  const statuses = statusOptions(resource, hasUnknown || requested === 'unknown')
  const status = statuses.find((value) => value === requested) ?? 'all'

  const filtered = useMemo(() => {
    const matches =
      kind === 'all' && status === 'all'
        ? rows
        : rows.filter(
            (row) =>
              (kind === 'all' || row.kind === kind) && (status === 'all' || (row.status ?? 'unknown') === status),
          )
    return filterByName(matches, query)
  }, [rows, kind, status, query])
  const selection = useRowSelection(filtered, status)

  return {
    filtered,
    selection,
    showEmptyState: !rows.length && status === 'all' && kind === 'all' && !query,
    toolbarProps: {
      query,
      onQueryChange(value: string) {
        setQuery(value)
        selection.clear()
      },
      typeFilter: kinds && {
        resource,
        kinds,
        value: kind,
        onChange(value: string) {
          setKind(value)
          selection.clear()
        },
      },
      statusFilter: {
        resource,
        statuses,
        value: status,
        onChange(value: string) {
          const next = new URLSearchParams(params)
          if (value === 'all') next.delete('status')
          else next.set('status', value)
          setParams(next, { replace: true })
        },
      },
    },
  }
}
