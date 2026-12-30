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
import { useNamespace } from '@/api/namespace'
import { resourceQueryOptions } from '@/api/queryUtils'
import { useReadAccess } from '@/api/readAccess'
import {
  useDeleteExperiments,
  useDeleteExperimentsUid,
  useGetExperiments,
  usePutExperimentsPauseUid,
  usePutExperimentsStartUid,
} from '@/openapi'
import type { TypesExperiment } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { Box, Button, Checkbox, IconButton, Link, Tooltip, Typography } from '@mui/joy'
import { ArchiveIcon, CirclePauseIcon, CirclePlayIcon, FlaskConicalIcon, PlusIcon } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import DataTable from '@/components/DataTable'
import BatchArchiveButton from '@/components/DataTable/BatchArchiveButton'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import SelectionSummary from '@/components/DataTable/SelectionSummary'
import {
  resourceListCard,
  resourceListPlaceholder,
  resourceListScroll,
  selectionTableStyles,
} from '@/components/DataTable/selectionLayout'
import useResourceFilters from '@/components/DataTable/useResourceFilters'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import ListTimestamp from '@/components/ListTimestamp'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import ReadError from '@/components/ReadError'
import StatusLabel from '@/components/StatusLabel'
import i18n, { T } from '@/components/T'

type ExperimentAction = 'archive' | 'pause' | 'start'

export default function Experiments() {
  const intl = useIntl()
  const navigate = useNavigate()

  const { setAlert, setConfirm } = useComponentActions()

  const namespace = useNamespace()
  const access = useReadAccess()
  const canRead = access.experiment && !access.error

  const {
    data: experiments = [],
    isLoading: loading,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetExperiments({ namespace }, { query: { ...resourceQueryOptions.query, enabled: canRead } })
  const {
    filtered: filteredExperiments,
    toolbarProps,
    selection,
    showEmptyState,
  } = useResourceFilters('experiments', experiments)
  const isEmpty = canRead && !isError && !loading && showEmptyState
  const { mutateAsync: archive } = useDeleteExperimentsUid()
  const { mutateAsync: archiveMany } = useDeleteExperiments()
  const { mutateAsync: pause } = usePutExperimentsPauseUid()
  const { mutateAsync: start } = usePutExperimentsStartUid()

  const confirmExperimentAction = (action: ExperimentAction, experiment: TypesExperiment) => {
    const mutate = { archive, pause, start }[action]
    const titleKey = action === 'archive' ? 'archives.single' : `common.${action}`

    setConfirm({
      title: `${i18n(titleKey, intl)} ${experiment.name}`,
      description: i18n(`common.${action}Desc`, intl),
      handle: async () => {
        await mutate({ uid: experiment.uid! })
        setAlert({ type: 'success', message: i18n(`confirm.success.${action}`, intl) })
        await refetch()
      },
    })
  }

  return (
    <>
      <PageHeader
        icon={<FlaskConicalIcon />}
        title={<T id="experiments.title" />}
        actions={
          <Button size="sm" color="primary" startDecorator={<PlusIcon />} onClick={() => navigate('/experiments/new')}>
            <T id="newExperiment.create" />
          </Button>
        }
      />

      <PanelCard sx={[resourceListCard, isEmpty && { flexGrow: 1 }]}>
        {access.error || (access.ready && !canRead) ? (
          <Box sx={{ m: 2 }}>
            <ReadError error={access.error} denied={!access.error} />
          </Box>
        ) : !access.ready || loading ? (
          <Box sx={resourceListPlaceholder}>
            <LoadingOverlay contained />
          </Box>
        ) : isError ? (
          <LoadErrorAlert
            error={error}
            message={<T id="experiments.loadFailed" />}
            onRetry={() => void refetch()}
            retrying={isFetching}
            sx={{ m: 2 }}
          />
        ) : !isEmpty ? (
          <div>
            <ResourceListToolbar {...toolbarProps}>
              <SelectionSummary {...selection.summaryProps} totalMessage="experiments.totalCount" />
              <BatchArchiveButton
                title={i18n('experiments.deleteMulti', intl)}
                selection={selection}
                archive={archiveMany}
                refetch={refetch}
              />
            </ResourceListToolbar>

            <DataTable
              label={i18n('experiments.title', intl)}
              scrollSx={resourceListScroll}
              size="sm"
              sx={selectionTableStyles}
            >
              <thead>
                <tr>
                  <th />
                  <th>
                    <T id="common.name" />
                  </th>
                  <th>
                    <T id="table.type" />
                  </th>
                  <th>
                    <T id="k8s.namespace" />
                  </th>
                  <th>
                    <T id="common.status" />
                  </th>
                  <th>
                    <T id="table.created" />
                  </th>
                  <th style={{ width: '1%', paddingLeft: 20 }}>
                    <T id="common.operation" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredExperiments.map((experiment) => (
                  <tr key={experiment.uid}>
                    <td>
                      <Checkbox size="sm" {...selection.checkboxProps(experiment)} />
                    </td>
                    <td>
                      <Tooltip title={experiment.name} sx={{ maxWidth: 'min(24rem, 90vw)' }}>
                        <Link
                          component="button"
                          level="title-sm"
                          underline="hover"
                          sx={{
                            display: 'block',
                            maxWidth: '100%',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                            textOverflow: 'ellipsis',
                          }}
                          onClick={() => navigate(`/experiments/${experiment.uid}`)}
                        >
                          {experiment.name}
                        </Link>
                      </Tooltip>
                      <Typography level="body-xs" color="neutral" noWrap title={experiment.uid}>
                        {experiment.uid}
                      </Typography>
                    </td>
                    <td>
                      <ExperimentTypeBadge kind={experiment.kind} />
                    </td>
                    <td>{experiment.namespace}</td>
                    <td>
                      <StatusLabel status={experiment.status} />
                    </td>
                    <td>
                      <Typography level="body-sm">
                        <ListTimestamp timestamp={experiment.created_at} locale={intl.locale} />
                      </Typography>
                    </td>
                    <td>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {experiment.status === 'paused' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('common.start', intl)}
                            onClick={() => confirmExperimentAction('start', experiment)}
                          >
                            <CirclePlayIcon size={16} />
                          </IconButton>
                        ) : experiment.status === 'running' || experiment.status === 'injecting' ? (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('common.pause', intl)}
                            onClick={() => confirmExperimentAction('pause', experiment)}
                          >
                            <CirclePauseIcon size={16} />
                          </IconButton>
                        ) : null}
                        {experiment.status !== 'deleting' && (
                          <IconButton
                            size="sm"
                            variant="plain"
                            color="neutral"
                            title={i18n('archives.single', intl)}
                            onClick={() => confirmExperimentAction('archive', experiment)}
                          >
                            <ArchiveIcon size={16} />
                          </IconButton>
                        )}
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : (
          <NotFound illustrated>
            <Typography>
              <T id="experiments.notFound" />
            </Typography>
          </NotFound>
        )}
      </PanelCard>
    </>
  )
}
