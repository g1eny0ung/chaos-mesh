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
import { Stale, isPermissionDenied } from '@/api/queryUtils'
import { translate } from '@/i18n/messages'
import {
  postTemplatesStatuschecks,
  putTemplatesStatuschecksStatuscheck,
  useGetCommonChaosAvailableNamespaces,
} from '@/openapi'
import type { TypesStatusCheckTemplateDetail } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { Button, Divider, Option, Stack, Typography } from '@mui/joy'
import { useWatch } from 'react-hook-form'

import AppDialog from '@/components/AppDialog'
import SaveFormButton from '@/components/AutoForm/SaveFormButton'
import { StatusCheckSpecFields } from '@/components/AutoForm/StatusCheckFields'
import { TemplateMetadataFields } from '@/components/AutoForm/StatusCheckTemplates'
import { formatRequestHeaders, statusCheckSpec } from '@/components/AutoForm/data'
import { statusCheckFormSchema, statusCheckTemplateSchema } from '@/components/AutoForm/validation'
import { Form, SelectField, useZodForm } from '@/components/FormField'
import { StatusCheckDetails } from '@/components/ObjectConfiguration/Node'
import { T } from '@/components/T'

interface TemplateDialogProps {
  template: TypesStatusCheckTemplateDetail
  mode: 'view' | 'edit' | 'copy'
  onClose: () => void
  onSaved: () => void
  onUse: () => void
  onModeChange: (mode: 'edit' | 'copy') => void
}

const copySchema = statusCheckFormSchema.extend(statusCheckTemplateSchema.shape)
const actions = { justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1 } as const

export default function TemplateDialog({ template, mode, onClose, onSaved, onUse, onModeChange }: TemplateDialogProps) {
  const { name = '', namespace = '', description = '', spec } = template
  const identity = (
    <Typography level="title-sm" sx={{ overflowWrap: 'anywhere' }}>
      {namespace}/{name}
    </Typography>
  )

  if (mode === 'view') {
    return (
      <AppDialog open title={<T id="templates.view" />} onClose={onClose} modalDialogProps={{ sx: { width: 620 } }}>
        <Stack spacing={2}>
          <Stack spacing={0.5}>
            {identity}
            {description && (
              <Typography level="body-sm" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {description}
              </Typography>
            )}
          </Stack>
          <StatusCheckDetails check={spec} />
          {(spec?.http?.headers || spec?.http?.body || /[?@#]/.test(spec?.http?.url ?? '')) && (
            <Typography level="body-sm">
              <T id="templates.fullRequest" />
            </Typography>
          )}
          <Stack direction="row" sx={actions}>
            <Button size="sm" variant="outlined" color="neutral" onClick={() => onModeChange('edit')}>
              <T id="common.edit" />
            </Button>
            <Button size="sm" variant="outlined" color="neutral" onClick={() => onModeChange('copy')}>
              <T id="common.copy" />
            </Button>
            <Button size="sm" onClick={onUse}>
              <T id="templates.use" />
            </Button>
          </Stack>
        </Stack>
      </AppDialog>
    )
  }

  return <TemplateEditor template={template} copying={mode === 'copy'} onClose={onClose} onSaved={onSaved} />
}

function TemplateEditor({
  template,
  copying,
  onClose,
  onSaved,
}: Pick<TemplateDialogProps, 'template' | 'onClose' | 'onSaved'> & { copying: boolean }) {
  const { name = '', namespace = '', description = '', spec } = template
  const { setAlert } = useComponentActions()
  const namespaces = useGetCommonChaosAvailableNamespaces({ query: { enabled: copying, staleTime: Stale.DAY } })
  const options = namespaces.data ?? []
  const initialValues = {
    name: copying ? `${name}-copy` : name,
    namespace,
    description,
    statusCheck: spec,
    requestHeaders: formatRequestHeaders(spec?.http?.headers),
  }
  const form = useZodForm(initialValues, copying ? copySchema : statusCheckFormSchema)
  const { isSubmitting, errors } = form.formState
  const targetNamespace = useWatch({ control: form.control, name: 'namespace' })

  async function submit(values: typeof initialValues) {
    const target = copying ? { name: values.name.trim(), namespace: values.namespace } : { name, namespace }
    if (copying && !options.includes(target.namespace)) return
    if (copying && target.name === name && target.namespace === namespace) {
      form.setError('name', { message: translate('templates.sameName') })
      return
    }

    const save = copying ? postTemplatesStatuschecks : putTemplatesStatuschecksStatuscheck
    try {
      await save({ ...target, description: values.description.trim(), spec: statusCheckSpec(values) })
    } catch (error) {
      form.setError('root', {
        message: isPermissionDenied(error)
          ? 'common.actionPermissionDenied'
          : copying
            ? 'statusCheckTemplates.saveFailed'
            : 'templates.updateFailed',
      })
      return
    }
    setAlert({ type: 'success', message: <T id="statusCheckTemplates.saved" /> })
    onSaved()
  }

  return (
    <AppDialog
      open
      title={<T id={copying ? 'templates.copy' : 'templates.edit'} />}
      onClose={isSubmitting ? undefined : onClose}
      modalDialogProps={{ sx: { width: 680 } }}
    >
      <Form methods={form} onSubmit={submit}>
        <Stack spacing={1.5} inert={isSubmitting}>
          {copying ? (
            <SelectField
              name="namespace"
              label={<T id="k8s.namespace" />}
              disabled={isSubmitting || !options.length}
              helperText={
                !options.length && (
                  <T
                    id={
                      namespaces.isFetching
                        ? 'newWorkflow.namespaceLoading'
                        : namespaces.isError
                          ? 'newWorkflow.namespaceLoadFailed'
                          : 'newWorkflow.noNamespaces'
                    }
                  />
                )
              }
            >
              {options.map((ns) => (
                <Option key={ns} value={ns}>
                  {ns}
                </Option>
              ))}
            </SelectField>
          ) : (
            <Typography level="title-sm" sx={{ overflowWrap: 'anywhere' }}>
              {namespace}/{name}
            </Typography>
          )}
          <TemplateMetadataFields includeName={copying} />
          <Divider />
          <StatusCheckSpecFields />
          {errors.root?.message && (
            <Typography level="body-sm" color="danger" role="alert">
              <T id={errors.root.message} />
            </Typography>
          )}
          <Stack direction="row" sx={actions}>
            <Button type="button" size="sm" color="neutral" variant="plain" onClick={onClose} disabled={isSubmitting}>
              <T id="common.cancel" />
            </Button>
            <SaveFormButton
              label={copying ? 'templates.createCopy' : 'templates.save'}
              disabled={copying && !options.includes(targetNamespace)}
            />
          </Stack>
        </Stack>
      </Form>
    </AppDialog>
  )
}
