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
import {
  useGetArchives,
  useGetArchivesSchedules,
  useGetArchivesSchedulesUid,
  useGetArchivesUid,
  useGetExperiments,
  useGetExperimentsUid,
  useGetSchedules,
  useGetSchedulesUid,
} from '@/openapi'
import type { TypesArchiveDetail, TypesExperimentDetail, TypesScheduleDetail } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { Box, Divider, Radio, RadioGroup, Skeleton, Stack, Typography } from '@mui/joy'
import { useEffect, useState } from 'react'
import { useIntl } from 'react-intl'

import PanelCard from '@/components/PanelCard'
import i18n from '@/components/T'

import RadioLabel from './RadioLabel'

interface LoadFromProps {
  namespace?: string
  callback?: (data: any) => void
  inSchedule?: boolean
  inWorkflow?: boolean
}

const LoadFrom: ReactFCWithChildren<LoadFromProps> = ({ callback, inSchedule, namespace }) => {
  const intl = useIntl()

  const { setAlert } = useComponentActions()

  const [metaInfo, setMetaInfo] = useState<{
    id: string
    type: string
  }>({
    id: '',
    type: '',
  })
  const [radio, setRadio] = useState('')

  const { data: experiments, isLoading: loading1 } = useGetExperiments(
    { namespace },
    { query: { enabled: !inSchedule } },
  )
  const { data: schedules, isLoading: loading2 } = useGetSchedules({ namespace }, { query: { enabled: inSchedule } })
  const experimentArchivesQuery = useGetArchives({ namespace }, { query: { enabled: !inSchedule } })
  const scheduleArchivesQuery = useGetArchivesSchedules({ namespace }, { query: { enabled: inSchedule } })
  const { data: archives, isLoading: loading3 } = inSchedule ? scheduleArchivesQuery : experimentArchivesQuery
  const loading = loading1 || loading2 || loading3

  const { data: scheduleData } = useGetSchedulesUid(metaInfo.id, {
    query: {
      enabled: metaInfo.type === 'schedule',
    },
  })
  const { data: experimentData } = useGetExperimentsUid(metaInfo.id, {
    query: {
      enabled: metaInfo.type === 'experiment',
    },
  })
  const { data: scheduleArchiveData } = useGetArchivesSchedulesUid(metaInfo.id, {
    query: {
      enabled: metaInfo.type === 'scheduleArchive',
    },
  })
  const { data: archiveData } = useGetArchivesUid(metaInfo.id, {
    query: {
      enabled: metaInfo.type === 'archive',
    },
  })

  useEffect(() => {
    function afterLoad(data: TypesScheduleDetail | TypesExperimentDetail | TypesArchiveDetail) {
      if (callback) {
        callback(data.kube_object)
      }

      setAlert({
        type: 'success',
        message: i18n('confirm.success.load', intl),
      })
    }

    if (scheduleData) {
      afterLoad(scheduleData)
    }

    if (experimentData) {
      afterLoad(experimentData)
    }

    if (scheduleArchiveData) {
      afterLoad(scheduleArchiveData)
    }

    if (archiveData) {
      afterLoad(archiveData)
    }

    setMetaInfo({
      id: '',
      type: '',
    })
  }, [scheduleData, experimentData, scheduleArchiveData, archiveData])

  const onRadioChange = (e: any) => {
    const [type, uuid] = e.target.value.split('+')

    switch (type) {
      case 's':
        setMetaInfo({
          id: uuid,
          type: 'schedule',
        })

        break
      case 'e':
        setMetaInfo({
          id: uuid,
          type: 'experiment',
        })

        break
      case 'a':
        if (inSchedule) {
          setMetaInfo({
            id: uuid,
            type: 'scheduleArchive',
          })
        } else {
          setMetaInfo({
            id: uuid,
            type: 'archive',
          })
        }

        break
    }

    setRadio(e.target.value)
  }

  return (
    <PanelCard>
      <RadioGroup value={radio} onChange={onRadioChange}>
        <Stack spacing={1.5}>
          {inSchedule && (
            <>
              <Typography>{i18n('schedules.title')}</Typography>

              {loading ? (
                Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="text" level="body-sm" />)
              ) : schedules && schedules.length > 0 ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                  }}
                >
                  {schedules.map((d) => (
                    <Radio
                      key={d.uid}
                      value={`s+${d.uid}`}
                      label={RadioLabel(d.name!, d.uid)}
                      color="primary"
                      sx={{ mr: 2, mb: 1 }}
                    />
                  ))}
                </Box>
              ) : (
                <Typography level="body-sm" color="neutral">
                  {i18n('schedules.notFound')}
                </Typography>
              )}

              <Divider />
            </>
          )}

          {!inSchedule && (
            <>
              <Typography>{i18n('experiments.title')}</Typography>

              {loading ? (
                Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="text" level="body-sm" />)
              ) : experiments && experiments.length > 0 ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                  }}
                >
                  {experiments.map((d) => (
                    <Radio
                      key={d.uid}
                      value={`e+${d.uid}`}
                      label={RadioLabel(d.name!, d.uid)}
                      color="primary"
                      sx={{ mr: 2, mb: 1 }}
                    />
                  ))}
                </Box>
              ) : (
                <Typography level="body-sm" color="neutral">
                  {i18n('experiments.notFound')}
                </Typography>
              )}

              <Divider />
            </>
          )}

          <Typography>{i18n('archives.title')}</Typography>

          {loading ? (
            Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="text" level="body-sm" />)
          ) : archives && archives.length > 0 ? (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
              }}
            >
              {archives.map((d) => (
                <Radio
                  key={d.uid}
                  value={`a+${d.uid}`}
                  label={RadioLabel(d.name!, d.uid)}
                  color="primary"
                  sx={{ mr: 2, mb: 1 }}
                />
              ))}
            </Box>
          ) : (
            <Typography level="body-sm" color="neutral">
              {i18n('archives.notFound')}
            </Typography>
          )}
        </Stack>
      </RadioGroup>
    </PanelCard>
  )
}

export default LoadFrom
