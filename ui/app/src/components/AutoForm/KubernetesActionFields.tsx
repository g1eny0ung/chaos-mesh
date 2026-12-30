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
import { Box, Checkbox, Stack } from '@mui/joy'
import { type ReactNode, useState } from 'react'
import { type FieldValues, useFormContext, useWatch } from 'react-hook-form'

import { Form, FormDraft, SpecLabel, Submit, useZodForm } from '@/components/FormField'
import { SectionToggle } from '@/components/FormField/FormSection'
import Scope from '@/components/Scope'
import { T } from '@/components/T'

import NetemEditor from './NetemEditor'
import { scopeInitialValues } from './data'
import { GeneratedFields, RelatedFieldErrors } from './fields'
import { kubernetesActionForm } from './kubernetesActionForm'
import { kubernetesActionSchema } from './kubernetesValidation'

function NetworkTargetFields() {
  const { setValue } = useFormContext()
  const hasTarget = useWatch({ name: 'target', compute: Boolean })
  const remoteCluster = useWatch({ name: 'remoteCluster' })
  const { data: namespaces = [] } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: hasTarget && !remoteCluster, staleTime: Stale.DAY },
  })

  return (
    <Stack spacing={1.5}>
      <Checkbox
        size="sm"
        checked={hasTarget}
        label={
          <SpecLabel name="target">
            <T id="newExperiment.sections.targetScope" />
          </SpecLabel>
        }
        onChange={(event) =>
          setValue('target', event.target.checked ? scopeInitialValues('k8s') : undefined, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />
      {hasTarget && <Scope env="k8s" namespaces={namespaces} remoteCluster={remoteCluster} prefix="target" />}
    </Stack>
  )
}

function MoreOptions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <Stack spacing={1.5}>
      <Box sx={{ textAlign: 'right' }}>
        <SectionToggle open={open} onClick={() => setOpen(!open)}>
          <T id="common.moreOptions" />
        </SectionToggle>
      </Box>
      {open && children}
    </Stack>
  )
}

export function KubernetesActionFields({ form }: { form: ReturnType<typeof kubernetesActionForm> }) {
  return (
    <>
      <RelatedFieldErrors kind={form.kind} />
      {form.netem.length > 0 && <NetemEditor groups={form.netem} />}
      <GeneratedFields fields={form.inline} kind={form.kind} />
      {form.additional.length > 0 && (
        <MoreOptions>
          <GeneratedFields fields={form.additional} kind={form.kind} />
        </MoreOptions>
      )}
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
  onDraft: (values: FieldValues) => void
  onSubmit: (values: FieldValues) => void
}) {
  const saved = useExperimentStore((state) => state.spec)
  const form = kubernetesActionForm(kind, action, saved)

  const methods = useZodForm(form.initial, kubernetesActionSchema(form))
  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <FormDraft onChange={onDraft} />
      <Stack spacing={1.5}>
        <KubernetesActionFields form={form} />
        <Submit />
      </Stack>
    </Form>
  )
}
