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
import { useGetCommonQueryNamespaces } from '@/openapi'
import { Autocomplete, Box, Button, FormControl, FormLabel, Input, Option, Select, Stack } from '@mui/joy'
import { useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import PanelCard from '@/components/PanelCard'
import i18n, { T } from '@/components/T'

import EventTimeRange from './EventTimeRange'
import type { Bounds, EventRange } from './timeRange'

const filterInputDelay = 300

export interface FilterDraft {
  namespace: string
  kind: string
  objectField: 'name' | 'object_id'
  objectValue: string
  timeRange: EventRange
}

const emptyDraft: FilterDraft = {
  namespace: '',
  kind: '',
  objectField: 'name',
  objectValue: '',
  timeRange: 'allTime',
}

interface EventFiltersProps {
  fixedNamespace?: string
  objectKinds: string[]
  initialFilters: FilterDraft
  appliedRange?: Bounds
  onFiltersChange: (draft: FilterDraft) => void
}

export default function EventFilters({
  fixedNamespace,
  objectKinds,
  initialFilters,
  appliedRange,
  onFiltersChange,
}: EventFiltersProps) {
  const intl = useIntl()
  const [draft, setDraft] = useState(initialFilters)
  const filterTimeout = useRef<number | undefined>(undefined)
  const { data: scope } = useGetCommonQueryNamespaces({ query: { enabled: false } })

  useEffect(() => () => window.clearTimeout(filterTimeout.current), [])

  function update<Field extends keyof FilterDraft>(
    field: Field,
    value: FilterDraft[Field],
    timing: 'immediate' | 'debounced' = 'immediate',
  ) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    window.clearTimeout(filterTimeout.current)

    if (timing === 'debounced') {
      filterTimeout.current = window.setTimeout(() => onFiltersChange(next), filterInputDelay)
    } else {
      onFiltersChange(next)
    }
  }

  function clear() {
    window.clearTimeout(filterTimeout.current)
    setDraft(emptyDraft)
    onFiltersChange(emptyDraft)
  }

  return (
    <PanelCard>
      <Box role="search" aria-label={i18n('events.filters.label', intl)}>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: { xs: 1, sm: 1.5 } }}>
          <FormControl size="sm" sx={{ flex: '1 1 8rem', minWidth: 0 }}>
            <FormLabel>
              <T id="k8s.namespace" />
            </FormLabel>
            {fixedNamespace ? (
              <Input name="namespace" value={fixedNamespace} readOnly />
            ) : (
              <Autocomplete
                clearText={i18n('common.clear', intl)}
                closeText={i18n('common.close', intl)}
                openText={i18n('common.open', intl)}
                freeSolo
                options={scope?.namespaces ?? []}
                value={draft.namespace || null}
                inputValue={draft.namespace}
                onChange={(_, value) => update('namespace', value ?? '')}
                onInputChange={(_, value, reason) => {
                  if (reason === 'input') update('namespace', value, 'debounced')
                }}
                placeholder={i18n('k8s.allNamespaces', intl)}
                slotProps={{ input: { name: 'namespace' } }}
              />
            )}
          </FormControl>
          <FormControl size="sm" sx={{ flex: '1 1 8rem', minWidth: 0 }}>
            <FormLabel>
              <T id="events.event.kind" />
            </FormLabel>
            <Select name="kind" value={draft.kind} onChange={(_, value) => update('kind', value ?? '')}>
              <Option value="">
                <T id="events.filters.allKinds" />
              </Option>
              {objectKinds.map((kind) => (
                <Option key={kind} value={kind}>
                  {kind}
                </Option>
              ))}
            </Select>
          </FormControl>
          <FormControl size="sm" sx={{ flex: '0 1 6rem' }}>
            <FormLabel>
              <T id="events.filters.matchBy" />
            </FormLabel>
            <Select
              name="match_by"
              value={draft.objectField}
              onChange={(_, value) => {
                if (value) update('objectField', value)
              }}
            >
              <Option value="name">
                <T id="common.name" />
              </Option>
              <Option value="object_id">UID</Option>
            </Select>
          </FormControl>
          <FormControl size="sm" sx={{ flex: '2 1 10rem', minWidth: 0 }}>
            <FormLabel>
              <T id={draft.objectField === 'name' ? 'events.filters.objectName' : 'events.filters.objectUid'} />
            </FormLabel>
            <Input
              name="object"
              value={draft.objectValue}
              onChange={(event) => update('objectValue', event.target.value, 'debounced')}
              placeholder={i18n('events.filters.exactMatch', intl)}
            />
          </FormControl>
          <Stack
            direction="row"
            useFlexGap
            sx={{ flex: '1 1 auto', alignItems: 'flex-end', gap: { xs: 1, sm: 1.5 }, minWidth: 0 }}
          >
            <EventTimeRange
              value={draft.timeRange}
              appliedRange={appliedRange}
              onChange={(value) => update('timeRange', value)}
            />
            <Button size="sm" type="button" variant="outlined" color="neutral" onClick={clear} sx={{ flexShrink: 0 }}>
              <T id="common.clear" />
            </Button>
          </Stack>
        </Stack>
      </Box>
    </PanelCard>
  )
}
