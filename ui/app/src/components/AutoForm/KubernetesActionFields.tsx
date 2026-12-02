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
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { useExperimentStore } from '@/zustand/experiment'
import { Checkbox, Stack } from '@mui/joy'
import { Form, Formik, type FormikValues, useFormikContext } from 'formik'

import { Submit } from '@/components/FormField'
import FormikEffect from '@/components/FormikEffect'
import MoreOptions from '@/components/MoreOptions'
import Scope from '@/components/Scope'
import { T } from '@/components/T'

import { scopeInitialValues } from './data'
import { renderForm } from './fields'
import { kubernetesActionForm } from './kubernetesActionForm'
import { kubernetesActionSchema, validateKubernetesAction } from './kubernetesValidation'

function NetworkTargetFields() {
  const { values, setFieldValue } = useFormikContext<FormikValues>()
  const hasTarget = Boolean(values.target)
  const { data: namespaces = [] } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: hasTarget, staleTime: Stale.DAY },
  })

  return (
    <Stack spacing={1.5}>
      <Checkbox
        size="sm"
        checked={hasTarget}
        label={<T id="newE.target.network.target.scope" />}
        onChange={(event) =>
          setFieldValue('target', event.target.checked ? scopeInitialValues({ hasSelector: true }) : undefined)
        }
      />
      {hasTarget && (
        <Scope
          env="k8s"
          kind="NetworkChaos"
          namespaces={namespaces}
          scope="target.selector"
          modeScope="target"
          autoSelectNamespace={!values.target.selector?.namespaces?.length}
          previewTitle={<T id="newE.target.network.target.podsPreview" />}
        />
      )}
    </Stack>
  )
}

export function KubernetesActionFields({ form }: { form: ReturnType<typeof kubernetesActionForm> }) {
  const props = useFormikContext<FormikValues>()
  const additional = renderForm(form.additional, props)

  return (
    <>
      {renderForm(form.fields, props)}
      {additional.length > 0 && (form.fields.length > 0 ? <MoreOptions>{additional}</MoreOptions> : additional)}
      {form.hasTarget && <NetworkTargetFields />}
    </>
  )
}

export default function KubernetesActionEditor({
  kind,
  action,
  onSubmit,
  onDraft,
}: {
  kind: string
  action?: string
  onDraft: (values: FormikValues) => void
  onSubmit: (values: FormikValues) => void
}) {
  const saved = useExperimentStore((state) => state.spec)
  const form = kubernetesActionForm(kind, action, saved)

  return (
    <Formik
      enableReinitialize
      initialValues={form.initial}
      validationSchema={kubernetesActionSchema(kind, action)}
      validate={(values) => validateKubernetesAction(kind, values)}
      onSubmit={onSubmit}
    >
      <Form>
        <FormikEffect didUpdate={onDraft} />
        <Stack spacing={1.5}>
          <KubernetesActionFields form={form} />
          <Submit />
        </Stack>
      </Form>
    </Formik>
  )
}
