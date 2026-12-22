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
import { useNamespace } from '@/api/namespace'
import { Stale, isPermissionDenied, resourceQueryOptions } from '@/api/queryUtils'
import {
  getTemplatesStatuschecksStatuscheck,
  useDeleteTemplatesStatuschecksStatuscheck,
  useGetCommonChaosAvailableNamespaces,
  useGetCommonQueryNamespaces,
  useGetTemplatesStatuschecks,
} from '@/openapi'
import type { TypesStatusCheckTemplateBase, TypesStatusCheckTemplateDetail } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { Alert, Box, Button, IconButton, Link, Option, Select, Stack, Typography } from '@mui/joy'
import { useMutation } from '@tanstack/react-query'
import { CopyIcon, LayersIcon, LibraryIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import ConfirmDialog from '@/components/ConfirmDialog'
import DataTable from '@/components/DataTable'
import ResourceListToolbar from '@/components/DataTable/ResourceListToolbar'
import filterByName from '@/components/DataTable/filterByName'
import {
  resourceListCard,
  resourceListPlaceholder,
  resourceListScroll,
  selectionTableInset,
} from '@/components/DataTable/selectionLayout'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import LoadErrorAlert from '@/components/LoadErrorAlert'
import LoadingOverlay from '@/components/LoadingOverlay'
import { useWorkflowFromTemplate } from '@/components/NewWorkflowNext/useWorkflowFromTemplate'
import NotFound from '@/components/NotFound'
import PageHeader from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import i18n, { T } from '@/components/T'

import TemplateDialog from './TemplateDialog'

type DialogMode = 'view' | 'edit' | 'copy'

export default function Templates() {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const startWorkflow = useWorkflowFromTemplate()
  const current = useNamespace()
  const { data: scope } = useGetCommonQueryNamespaces({ query: { enabled: false } })
  const targets = useGetCommonChaosAvailableNamespaces({ query: { staleTime: Stale.DAY } })
  const namespaces = targets.data ?? []
  const [filter, setFilter] = useState<string>()
  const selected = filter ?? current ?? (scope?.all ? 'All' : namespaces.length === 1 ? namespaces[0] : undefined)
  const namespace = selected === 'All' ? undefined : selected
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<{ mode: DialogMode; template: TypesStatusCheckTemplateDetail }>()
  const [removing, setRemoving] = useState<TypesStatusCheckTemplateBase>()
  const list = useGetTemplatesStatuschecks(
    { namespace },
    { query: { ...resourceQueryOptions.query, enabled: !!selected, gcTime: 0 } },
  )
  const rows = filterByName(list.data ?? [], query)

  const details = useMutation({
    mutationFn: ({ name, namespace }: TypesStatusCheckTemplateBase) =>
      getTemplatesStatuschecksStatuscheck({ name: name!, namespace: namespace! }),
    gcTime: 0,
    meta: { permissionErrorToast: 'common.readDenied' },
  })
  const remove = useDeleteTemplatesStatuschecksStatuscheck({
    mutation: { meta: { permissionErrorToast: 'templates.deleteDenied' } },
  })

  function open(row: TypesStatusCheckTemplateBase, mode: DialogMode | 'use') {
    details.mutate(row, {
      onSuccess(template) {
        if (!template.name || !template.namespace || !template.spec?.http) {
          setAlert({ type: 'error', message: <T id="statusCheckTemplates.loadFailed" /> })
        } else if (mode === 'use') {
          void startWorkflow(template)
        } else {
          setDialog({ mode, template })
        }
      },
    })
  }

  return (
    <>
      <PageHeader icon={<LibraryIcon />} title={<T id="templates.title" />} />
      <PanelCard sx={resourceListCard}>
        <ResourceListToolbar
          query={query}
          onQueryChange={setQuery}
          extraFilter={
            (scope?.all || namespaces.length > 1) && (
              <Select
                size="sm"
                variant="soft"
                color={namespace ? 'primary' : 'neutral'}
                aria-label={i18n('k8s.namespace', intl)}
                startDecorator={<LayersIcon />}
                placeholder={i18n('k8s.namespace', intl)}
                value={selected ?? null}
                onChange={(_, value) => {
                  details.reset()
                  setFilter(value ?? undefined)
                }}
                sx={{ minWidth: 160, maxWidth: '20rem' }}
                slotProps={{ button: { sx: { display: 'block', textAlign: 'start', textOverflow: 'ellipsis' } } }}
              >
                {scope?.all && (
                  <Option value="All">
                    <T id="k8s.allNamespaces" />
                  </Option>
                )}
                {namespaces.map((ns) => (
                  <Option key={ns} value={ns}>
                    {ns}
                  </Option>
                ))}
              </Select>
            )
          }
        >
          {list.isSuccess && (
            <Typography level="body-sm" aria-live="polite">
              <T id="templates.count" values={{ count: rows.length }} />
            </Typography>
          )}
        </ResourceListToolbar>
        {list.isLoading || (!selected && targets.isLoading) ? (
          <Box sx={resourceListPlaceholder}>
            <LoadingOverlay contained />
          </Box>
        ) : !selected ? (
          <Typography level="body-sm" sx={{ m: 2 }}>
            <T
              id={
                targets.isError
                  ? 'newWorkflow.namespaceLoadFailed'
                  : namespaces.length
                    ? 'validation.namespace'
                    : 'newWorkflow.noNamespaces'
              }
            />
          </Typography>
        ) : list.isError ? (
          isPermissionDenied(list.error) ? (
            <Alert role="alert" color="warning" sx={{ m: 2 }}>
              <T id={namespace ? 'templates.readDenied' : 'templates.selectNamespace'} />
            </Alert>
          ) : (
            <LoadErrorAlert
              error={list.error}
              message={<T id="common.readFailed" />}
              onRetry={() => void list.refetch()}
              retrying={list.isFetching}
              sx={{ m: 2 }}
            />
          )
        ) : !rows.length ? (
          <NotFound illustrated>
            <Typography level="body-sm">
              <T id={query.trim() ? 'table.noMatches' : 'templates.empty'} />
            </Typography>
          </NotFound>
        ) : (
          <DataTable
            size="sm"
            label={i18n('templates.title', intl)}
            scrollSx={{ ...resourceListScroll, containerType: 'inline-size' }}
            sx={{
              '--TableCell-paddingX': selectionTableInset,
              '& tbody td': { py: { xs: 1, sm: 1.5 }, verticalAlign: 'middle' },
              '& tbody td:not(:last-of-type)': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
              '& tbody td:first-of-type, & tbody td:nth-of-type(4)': { minWidth: '9rem' },
              '@container (max-width: 50rem)': {
                '--TableCell-height': 'auto',
                '--TableCell-borderColor': 'transparent',
                '& thead': { position: 'absolute', clipPath: 'inset(100%)' },
                '& tbody tr': {
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto',
                  alignItems: 'center',
                  gap: 0.75,
                  p: 1.5,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                },
                '& tbody tr td': { p: 0 },
                '& tbody td:first-of-type': { minWidth: 0 },
                '& tbody td:nth-of-type(3)': { color: 'text.tertiary' },
                '& tbody td:nth-of-type(n+3)': { gridColumn: '1 / -1' },
                '& tbody td:last-of-type': { justifySelf: 'end', mt: 0.5 },
              },
            }}
          >
            <thead>
              <tr>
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
                  <T id="templates.description" />
                </th>
                <th style={{ width: '1%' }}>
                  <T id="common.operation" />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.uid}>
                  <td>
                    <Link component="button" level="title-sm" underline="hover" onClick={() => open(row, 'view')}>
                      {row.name}
                    </Link>
                  </td>
                  <td>
                    <ExperimentTypeBadge kind="StatusCheck" />
                  </td>
                  <td>{row.namespace}</td>
                  <td>{row.description || '—'}</td>
                  <td>
                    <Stack direction="row" spacing={0.5}>
                      <Button size="sm" variant="soft" onClick={() => open(row, 'use')}>
                        <T id="templates.use" />
                      </Button>
                      <IconButton
                        size="sm"
                        variant="plain"
                        color="neutral"
                        aria-label={i18n('common.edit', intl)}
                        title={i18n('common.edit', intl)}
                        onClick={() => open(row, 'edit')}
                      >
                        <PencilIcon />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="plain"
                        color="neutral"
                        aria-label={i18n('common.copy', intl)}
                        title={i18n('common.copy', intl)}
                        onClick={() => open(row, 'copy')}
                      >
                        <CopyIcon />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="plain"
                        color="danger"
                        aria-label={i18n('common.delete', intl)}
                        title={i18n('common.delete', intl)}
                        onClick={() => setRemoving(row)}
                      >
                        <Trash2Icon />
                      </IconButton>
                    </Stack>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {details.isPending && <LoadingOverlay contained />}
      </PanelCard>
      {dialog && (
        <TemplateDialog
          {...dialog}
          onClose={() => setDialog(undefined)}
          onModeChange={(mode) => setDialog({ ...dialog, mode })}
          onUse={() => void startWorkflow(dialog.template)}
          onSaved={() => {
            setDialog(undefined)
            void list.refetch()
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          open
          title={<T id="templates.deleteTitle" values={{ name: removing.namespace + '/' + removing.name }} />}
          description={<T id="templates.deleteHint" />}
          confirmText={<T id="common.delete" />}
          confirmButtonProps={{ color: 'danger' }}
          onClose={() => setRemoving(undefined)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync({ params: { namespace: removing.namespace!, name: removing.name! } })
            } catch {
              // The mutation cache and API interceptor already report failures.
              return
            }
            setAlert({ type: 'success', message: <T id="confirm.success.delete" /> })
            void list.refetch()
          }}
        />
      )}
    </>
  )
}
