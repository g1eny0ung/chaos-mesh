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
import { type ChangeEvent, useMemo, useState } from 'react'

interface Row {
  uid?: string
  name?: string
  status?: string
}

export default function useRowSelection(rows: Row[], statusFilter?: string) {
  const [selection, setSelection] = useState(() => ({ statusFilter, ids: new Set<string>() }))
  const selectable = useMemo(() => {
    const ids = new Set<string>()
    for (const { uid, status } of rows) {
      if (uid && status !== 'deleting') ids.add(uid)
    }
    return ids
  }, [rows])

  // History can change the status filter, and a refresh can move rows out of the result.
  const select = (ids: Set<string>) => setSelection({ statusFilter, ids })
  const selectedUids =
    selection.statusFilter === statusFilter ? [...selection.ids].filter((uid) => selectable.has(uid)) : []
  if (selectedUids.length !== selection.ids.size) select(new Set(selectedUids))

  function onChange({ target: { value, checked } }: ChangeEvent<HTMLInputElement>) {
    const next = new Set(selection.ids)
    if (checked) next.add(value)
    else next.delete(value)
    select(next)
  }

  return {
    selectedUids,
    clear: () => select(new Set()),
    remove(uids: string[]) {
      setSelection((current) => {
        const next = new Set(current.ids)
        for (const uid of uids) next.delete(uid)
        return { ...current, ids: next }
      })
    },
    summaryProps: {
      selectableCount: selectable.size,
      selectedCount: selectedUids.length,
      totalCount: rows.length,
      onSelectAll: (checked: boolean) => select(checked ? selectable : new Set()),
    },
    checkboxProps({ uid, name }: Row) {
      return {
        value: uid,
        checked: !!uid && selection.ids.has(uid),
        disabled: !uid || !selectable.has(uid),
        slotProps: { input: { 'aria-label': name || uid } },
        onChange,
      }
    },
  }
}
