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
import { type EventPageFilters } from '@/api/events'
import { Stale } from '@/api/queryUtils'
import experiments from '@/formik/experiments'
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { Autocomplete, Box, Button, FormControl, FormLabel, Input, Option, Select, Stack, Typography } from '@mui/joy'
import { useEffect, useId, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import PanelCard from '@/components/PanelCard'
import i18n, { T } from '@/components/T'

import DateTime from '@/lib/luxon'

const objectKinds = [...Object.keys(experiments), 'Schedule', 'Workflow', 'WorkflowNode'].sort()
const lookbackHours = { lastHour: 1, lastDay: 24, lastWeek: 168 } as const
type TimeRange = 'allTime' | keyof typeof lookbackHours | 'custom'
const timeRanges: TimeRange[] = ['allTime', 'lastHour', 'lastDay', 'lastWeek', 'custom']
const filterInputDelay = 300

interface FilterDraft {
  namespace: string
  kind: string
  objectField: 'name' | 'object_id'
  objectValue: string
  timeRange: TimeRange
  start: string
  end: string
}

const emptyDraft: FilterDraft = {
  namespace: '',
  kind: '',
  objectField: 'name',
  objectValue: '',
  timeRange: 'allTime',
  start: '',
  end: '',
}

interface EventFiltersProps {
  fixedNamespace?: string
  onFiltersChange: (filters: EventPageFilters) => void
}

export default function EventFilters({ fixedNamespace, onFiltersChange }: EventFiltersProps) {
  const intl = useIntl()
  const [draft, setDraft] = useState(emptyDraft)
  const [invalidRange, setInvalidRange] = useState(false)
  const rangeErrorId = useId()
  const filterTimeout = useRef<number | undefined>(undefined)
  const { data: namespaces } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: !fixedNamespace, staleTime: Stale.DAY },
  })

  useEffect(() => () => window.clearTimeout(filterTimeout.current), [])

  function update<Field extends keyof FilterDraft>(
    field: Field,
    value: FilterDraft[Field],
    timing: 'immediate' | 'debounced' = 'immediate',
  ) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    setInvalidRange(false)
    window.clearTimeout(filterTimeout.current)

    if (timing === 'debounced') {
      filterTimeout.current = window.setTimeout(() => publishFilters(next), filterInputDelay)
    } else {
      publishFilters(next)
    }
  }

  function publishFilters(draft: FilterDraft) {
    const filters: EventPageFilters = {}
    const namespace = draft.namespace.trim()
    const object = draft.objectValue.trim()

    if (!fixedNamespace && namespace) filters.namespace = [namespace]
    if (draft.kind) filters.kind = [draft.kind]
    if (object) filters[draft.objectField] = [object]

    if (draft.timeRange === 'custom') {
      if (!draft.start || !draft.end) return

      const start = DateTime.fromISO(draft.start)
      const end = DateTime.fromISO(draft.end)
      if (!start.isValid || !end.isValid || start > end) {
        setInvalidRange(true)
        return
      }
      filters.start = start.toUTC().toISO() ?? undefined
      filters.end = end.toUTC().toISO() ?? undefined
    } else if (draft.timeRange !== 'allTime') {
      const end = DateTime.utc()
      filters.start = end.minus({ hours: lookbackHours[draft.timeRange] }).toISO() ?? undefined
      filters.end = end.toISO() ?? undefined
    }

    onFiltersChange(filters)
  }

  function clear() {
    window.clearTimeout(filterTimeout.current)
    setDraft(emptyDraft)
    setInvalidRange(false)
    onFiltersChange({})
  }

  return (
    <PanelCard sx={{ p: 2 }}>
      <Box role="search" aria-label={i18n('events.filters.label', intl)}>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
          <FormControl size="sm" sx={{ flex: '1 1 9rem' }}>
            <FormLabel>
              <T id="events.event.namespace" />
            </FormLabel>
            {fixedNamespace ? (
              <Input name="namespace" value={fixedNamespace} readOnly />
            ) : (
              <Autocomplete
                freeSolo
                options={namespaces ?? []}
                value={draft.namespace || null}
                inputValue={draft.namespace}
                onChange={(_, value) => update('namespace', value ?? '')}
                onInputChange={(_, value, reason) => {
                  if (reason === 'input') update('namespace', value, 'debounced')
                }}
                placeholder={i18n('events.filters.allNamespaces', intl)}
                slotProps={{ input: { name: 'namespace' } }}
              />
            )}
          </FormControl>
          <FormControl size="sm" sx={{ flex: '1 1 9rem' }}>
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
          <FormControl size="sm" sx={{ flex: '0 1 7rem' }}>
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
          <FormControl size="sm" sx={{ flex: '2 1 12rem' }}>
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
          <FormControl size="sm" sx={{ flex: '1 1 9rem' }}>
            <FormLabel>
              <T id="events.filters.timeRange" />
            </FormLabel>
            <Select
              name="time_range"
              value={draft.timeRange}
              onChange={(_, value) => {
                if (value) update('timeRange', value)
              }}
            >
              {timeRanges.map((range) => (
                <Option key={range} value={range}>
                  <T id={`events.filters.${range}`} />
                </Option>
              ))}
            </Select>
          </FormControl>
          {draft.timeRange === 'custom' && (
            <>
              <FormControl size="sm" required sx={{ flex: '1 1 11rem' }}>
                <FormLabel>
                  <T id="events.filters.start" />
                </FormLabel>
                <Input
                  name="start"
                  type="datetime-local"
                  value={draft.start}
                  onChange={(event) => update('start', event.target.value, 'debounced')}
                />
              </FormControl>
              <FormControl size="sm" required error={invalidRange} sx={{ flex: '1 1 11rem' }}>
                <FormLabel>
                  <T id="events.filters.end" />
                </FormLabel>
                <Input
                  name="end"
                  type="datetime-local"
                  value={draft.end}
                  onChange={(event) => update('end', event.target.value, 'debounced')}
                  slotProps={{ input: { 'aria-describedby': invalidRange ? rangeErrorId : undefined } }}
                />
              </FormControl>
            </>
          )}
          <Button size="sm" type="button" variant="outlined" color="neutral" onClick={clear}>
            <T id="events.filters.clear" />
          </Button>
        </Stack>
        {invalidRange && (
          <Typography id={rangeErrorId} role="alert" level="body-xs" color="danger" sx={{ mt: 1 }}>
            <T id="events.filters.invalidRange" />
          </Typography>
        )}
      </Box>
    </PanelCard>
  )
}
