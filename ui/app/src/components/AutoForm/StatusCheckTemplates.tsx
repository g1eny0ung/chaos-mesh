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
import { Stale, isPermissionDenied } from '@/api/queryUtils'
import {
  getTemplatesStatuschecksStatuscheck,
  postTemplatesStatuschecks,
  useGetCommonChaosAvailableNamespaces,
  useGetTemplatesStatuschecks,
} from '@/openapi'
import { useComponentActions } from '@/zustand/component'
import { Button, Option, Stack, Typography } from '@mui/joy'
import { type MouseEvent, useState } from 'react'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { z } from 'zod'

import AppDialog from '@/components/AppDialog'
import { Form, SelectField, TextField, useZodForm } from '@/components/FormField'
import { T } from '@/components/T'

import { formatRequestHeaders, statusCheckSpec } from './data'
import { statusCheckTemplateSchema } from './validation'

export function TemplateMetadataFields({ includeName = true }: { includeName?: boolean }) {
  const { isSubmitting } = useFormState()
  return (
    <>
      {includeName && (
        <TextField name="name" inputProps={{ readOnly: isSubmitting }} label={<T id="statusCheckTemplates.name" />} />
      )}
      <TextField
        name="description"
        inputProps={{ readOnly: isSubmitting }}
        label={<T id="statusCheckTemplates.description" />}
        multiline
        rows={2}
      />
      <Typography level="body-sm" color="warning">
        <T id="statusCheckTemplates.configMap" />
      </Typography>
    </>
  )
}

type TemplateFields = { namespace?: string; name: string; description: string }

function TemplateDialog({ saving, close }: { saving: boolean; close: () => void }) {
  const node = useFormContext()
  const { setAlert } = useComponentActions()
  const current = useNamespace()
  const namespaces = useGetCommonChaosAvailableNamespaces({ query: { staleTime: Stale.DAY } })
  const options = namespaces.data ?? []
  const defaultNamespace = current && options.includes(current) ? current : options.length === 1 ? options[0] : ''
  const form = useZodForm<TemplateFields>(
    { name: saving ? node.getValues('name').trim() : '', description: '' },
    saving ? statusCheckTemplateSchema : z.object({}),
  )
  const { errors, isSubmitting } = form.formState
  const [chosenNamespace, selectedName] = useWatch({ control: form.control, name: ['namespace', 'name'] })
  const namespace = chosenNamespace || defaultNamespace
  const templates = useGetTemplatesStatuschecks(
    { namespace },
    {
      query: { enabled: !saving && !!namespace, retry: false, gcTime: 0 },
    },
  )
  const list = templates.data ?? []
  const selected = list.find((item) => item.name === selectedName)
  const title = saving ? 'statusCheckTemplates.save' : 'statusCheckTemplates.load'
  let unavailable: string | undefined
  if (!options.length) {
    unavailable = namespaces.isFetching
      ? 'newWorkflow.namespaceLoading'
      : namespaces.isError
        ? 'newWorkflow.namespaceLoadFailed'
        : 'newWorkflow.noNamespaces'
  } else if (!saving && namespace && !list.length) {
    if (templates.isFetching) unavailable = 'common.loading'
    else if (templates.isError)
      unavailable = isPermissionDenied(templates.error) ? 'common.readDenied' : 'common.readFailed'
    else unavailable = 'statusCheckTemplates.empty'
  }

  async function submit(fields: TemplateFields) {
    const name = fields.name.trim()
    if (!namespace || !name || (!saving && !selected)) return

    try {
      if (saving) {
        await postTemplatesStatuschecks({
          namespace,
          name,
          description: fields.description.trim(),
          spec: statusCheckSpec(node.getValues()),
        })
        setAlert({ type: 'success', message: <T id="statusCheckTemplates.saved" /> })
      } else {
        const { spec } = await getTemplatesStatuschecksStatuscheck({ namespace, name })
        if (!spec?.http) return form.setError('root', { message: 'statusCheckTemplates.loadFailed' })
        const { validateWorkflowStatusCheck } = await import('@/lib/experimentImport')
        validateWorkflowStatusCheck(spec, 'spec')
        // Explicitly clear optional controls, otherwise they fall back to the original node's defaults.
        node.setValues(
          {
            statusCheck: {
              duration: '',
              mode: null,
              intervalSeconds: '',
              timeoutSeconds: '',
              failureThreshold: '',
              successThreshold: '',
              recordsHistoryLimit: '',
              ...spec,
              http: { method: null, body: null, ...spec.http, criteria: { expression: '', ...spec.http.criteria } },
            },
            requestHeaders: formatRequestHeaders(spec.http.headers),
          },
          { shouldDirty: true },
        )
        node.clearErrors(['statusCheck', 'requestHeaders'])
      }
      close()
    } catch (error) {
      form.setError('root', {
        message: isPermissionDenied(error)
          ? 'common.actionPermissionDenied'
          : saving
            ? 'statusCheckTemplates.saveFailed'
            : 'statusCheckTemplates.loadFailed',
      })
    }
  }

  return (
    <AppDialog open title={<T id={title} />} onClose={isSubmitting ? undefined : close}>
      <Form methods={form} onSubmit={submit}>
        <Stack spacing={2}>
          <SelectField
            name="namespace"
            label={<T id="k8s.namespace" />}
            defaultValue={defaultNamespace || undefined}
            disabled={isSubmitting || !options.length}
            onChange={() => {
              form.clearErrors('root')
              if (!saving) form.setValue('name', '')
            }}
          >
            {options.map((ns) => (
              <Option key={ns} value={ns}>
                {ns}
              </Option>
            ))}
          </SelectField>
          {unavailable && (
            <Typography level="body-sm">
              <T id={unavailable} />
            </Typography>
          )}
          {saving ? (
            <TemplateMetadataFields />
          ) : (
            !unavailable &&
            namespace && (
              <>
                <SelectField
                  name="name"
                  label={<T id="statusCheckTemplates.name" />}
                  disabled={isSubmitting}
                  onChange={() => form.clearErrors('root')}
                  helperText={selected?.description}
                >
                  {list.map((item) => (
                    <Option key={item.uid ?? item.name} value={item.name}>
                      {item.name}
                    </Option>
                  ))}
                </SelectField>
                <Typography level="body-sm">
                  <T id="statusCheckTemplates.replace" />
                </Typography>
              </>
            )
          )}
          {errors.root?.message && (
            <Typography level="body-sm" color="danger" role="alert">
              <T id={errors.root.message} />
            </Typography>
          )}
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button type="button" size="sm" variant="plain" color="neutral" disabled={isSubmitting} onClick={close}>
              <T id="common.cancel" />
            </Button>
            <Button type="submit" size="sm" loading={isSubmitting} disabled={!namespace || (!saving && !selected)}>
              <T id={title} />
            </Button>
          </Stack>
        </Stack>
      </Form>
    </AppDialog>
  )
}

export default function StatusCheckTemplates() {
  const [action, setAction] = useState<'load' | 'save'>()
  const { trigger } = useFormContext()
  const { setAlert } = useComponentActions()

  async function openSave(event: MouseEvent<HTMLButtonElement>) {
    if (!event.currentTarget.form?.reportValidity()) return
    if (!(await trigger(['statusCheck', 'requestHeaders'], { shouldFocus: true }))) {
      setAlert({ type: 'error', message: <T id="statusCheckTemplates.invalidFields" /> })
      return
    }
    setAction('save')
  }

  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button type="button" size="sm" variant="outlined" color="neutral" onClick={() => setAction('load')}>
        <T id="statusCheckTemplates.load" />
      </Button>
      <Button type="button" size="sm" variant="outlined" color="neutral" onClick={openSave}>
        <T id="statusCheckTemplates.save" />
      </Button>
      {action && <TemplateDialog saving={action === 'save'} close={() => setAction(undefined)} />}
    </Stack>
  )
}
