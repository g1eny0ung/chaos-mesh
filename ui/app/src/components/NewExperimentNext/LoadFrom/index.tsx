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
import { resourceQueryOptions } from '@/api/queryUtils'
import {
  getArchivesSchedulesUid,
  getArchivesUid,
  getExperimentsUid,
  getSchedulesUid,
  useGetArchives,
  useGetArchivesSchedules,
  useGetExperiments,
  useGetSchedules,
} from '@/openapi'
import { showActionPermissionError } from '@/reactQueryClient'
import { useComponentActions } from '@/zustand/component'
import { Box, Divider, Radio, RadioGroup, Skeleton, Stack, Typography } from '@mui/joy'
import truncate from 'lodash/truncate'
import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import LoadErrorAlert from '@/components/LoadErrorAlert'
import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import type { parseYAML } from '@/lib/experimentForm'

interface LoadFromProps {
  namespace?: string
  callback: (data: Parameters<typeof parseYAML>[0]) => void
  inSchedule?: boolean
}

export default function LoadFrom({ callback, inSchedule, namespace }: LoadFromProps) {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const [radio, setRadio] = useState('')
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  const options = (enabled: boolean) => ({ query: { ...resourceQueryOptions.query, enabled } })
  const experiments = useGetExperiments({ namespace }, options(!inSchedule))
  const schedules = useGetSchedules({ namespace }, options(Boolean(inSchedule)))
  const experimentArchives = useGetArchives({ namespace }, options(!inSchedule))
  const scheduleArchives = useGetArchivesSchedules({ namespace }, options(Boolean(inSchedule)))
  const resource = inSchedule ? 'schedules' : 'experiments'
  const sections = [
    { label: resource, query: inSchedule ? schedules : experiments },
    { label: 'archives', query: inSchedule ? scheduleArchives : experimentArchives },
  ]

  const onRadioChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target
    const [type, uid] = value.split('+')
    const load =
      type === 'archives'
        ? inSchedule
          ? getArchivesSchedulesUid
          : getArchivesUid
        : inSchedule
          ? getSchedulesUid
          : getExperimentsUid

    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setRadio(value)

    const detail = await load(uid, controller.signal).catch((error: unknown) => {
      showActionPermissionError(error)
    })
    if (controller.signal.aborted) return
    if (!detail) {
      setRadio('')
      return
    }

    try {
      callback(detail.kube_object as Parameters<typeof parseYAML>[0])
      setAlert({ type: 'success', message: i18n('confirm.success.load', intl) })
    } catch (error) {
      setRadio('')
      setAlert({
        type: 'error',
        message: error instanceof Error ? error.message : i18n(`${type}.loadFailed`, intl),
      })
    }
  }

  return (
    <PanelCard>
      <RadioGroup value={radio} onChange={onRadioChange}>
        <Stack divider={<Divider />} spacing={1.5}>
          {sections.map(({ label, query }) => (
            <Stack key={label} spacing={1.5}>
              <Typography>{i18n(`${label}.title`, intl)}</Typography>
              {query.isLoading ? (
                Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="text" level="body-sm" />)
              ) : query.isError ? (
                <LoadErrorAlert
                  error={query.error}
                  message={i18n(`${label}.loadFailed`, intl)}
                  onRetry={() => void query.refetch()}
                  retrying={query.isFetching}
                />
              ) : query.data?.length ? (
                <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                  {query.data.map((item) => (
                    <Radio
                      key={item.uid}
                      value={`${label}+${item.uid}`}
                      label={
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography>{item.name}</Typography>
                          {item.uid && (
                            <Typography level="body-sm" color="neutral" title={item.uid} sx={{ ml: 3 }}>
                              {truncate(item.uid)}
                            </Typography>
                          )}
                        </Box>
                      }
                      color="primary"
                      sx={{ mr: 2, mb: 1 }}
                    />
                  ))}
                </Box>
              ) : (
                <Typography level="body-sm" color="neutral">
                  {i18n(`${label}.notFound`, intl)}
                </Typography>
              )}
            </Stack>
          ))}
        </Stack>
      </RadioGroup>
    </PanelCard>
  )
}
