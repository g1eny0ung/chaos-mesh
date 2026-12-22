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
 */
import { useNamespace, useSwitchNamespace } from '@/api/namespace'
import { useGetCommonQueryNamespaces, usePostSchedules } from '@/openapi'
import type { CoreWorkflowDetail, V1alpha1Schedule, V1alpha1WorkflowSpec } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useSettingStore } from '@/zustand/setting'
import { Button, Stack, Typography } from '@mui/joy'
import { CalendarClockIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { z } from 'zod'

import AppDialog from '@/components/AppDialog'
import { message } from '@/components/AutoForm/constraints'
import { resourceNameSchema } from '@/components/AutoForm/validation'
import { Form, TextField, useZodForm } from '@/components/FormField'
import ScheduleFields from '@/components/Schedule/ScheduleFields'
import { data, schema, splitSchedule } from '@/components/Schedule/types'
import { T } from '@/components/T'

// The scheduler uses the schedule name as the managed-by label on each run.
const validation = z.object({
  name: resourceNameSchema.max(63, message('workflows.scheduleNameLength')),
  spec: z.object(schema),
})

export default function ScheduleWorkflow({ workflow }: { workflow: CoreWorkflowDetail }) {
  const { name, namespace, kube_object } = workflow
  const spec = kube_object?.spec as V1alpha1WorkflowSpec | undefined
  const [snapshot, setSnapshot] = useState<V1alpha1WorkflowSpec>()
  const navigate = useNavigate()
  const current = useNamespace()
  const switchNamespace = useSwitchNamespace()
  const { data: scope } = useGetCommonQueryNamespaces({ query: { enabled: false } })
  const { setAlert } = useComponentActions()
  const debugMode = useSettingStore((state) => state.debugMode)
  const { mutate, isPending } = usePostSchedules()

  const initialValues = { name: name && name.length <= 63 ? name : '', spec: data }
  const form = useZodForm(initialValues, validation)
  if (!namespace || !spec?.entry || !spec.templates?.length) return null

  const submit = ({ name, spec }: typeof initialValues) => {
    const schedule: V1alpha1Schedule = {
      apiVersion: 'chaos-mesh.org/v1alpha1',
      kind: 'Schedule',
      metadata: { name: name.trim(), namespace },
      spec: { ...splitSchedule(spec).settings, type: 'Workflow', workflow: snapshot },
    }
    if (debugMode) {
      console.info('Schedule workflow', schedule)
      return
    }
    mutate(
      { data: schedule },
      {
        onSuccess: () => {
          setAlert({ type: 'success', message: <T id="confirm.success.create" /> })
          if (current && current !== namespace && scope?.namespaces.includes(namespace)) switchNamespace(namespace)
          navigate('/schedules')
        },
      },
    )
  }
  const close = () => setSnapshot(undefined)

  return (
    <>
      <Button
        size="sm"
        startDecorator={<CalendarClockIcon />}
        onClick={() => {
          form.reset(initialValues)
          setSnapshot(spec)
        }}
      >
        <T id="workflows.schedule" />
      </Button>
      <AppDialog
        open={!!snapshot}
        onClose={isPending ? undefined : close}
        title={<T id="workflows.scheduleTitle" />}
        modalDialogProps={{ sx: { width: 520 } }}
      >
        <Form methods={form} onSubmit={submit}>
          <Stack spacing={2}>
            <Typography level="body-sm" sx={{ overflowWrap: 'anywhere' }}>
              <T
                id="workflows.scheduleHint"
                values={{
                  workflow: (
                    <strong>
                      {namespace}/{name}
                    </strong>
                  ),
                }}
              />
            </Typography>
            <TextField name="name" label={<T id="workflows.scheduleName" />} />
            <ScheduleFields scope="spec" />
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <Button type="button" size="sm" variant="plain" color="neutral" disabled={isPending} onClick={close}>
                <T id="common.cancel" />
              </Button>
              <Button type="submit" size="sm" loading={isPending}>
                <T id="workflows.createSchedule" />
              </Button>
            </Stack>
          </Stack>
        </Form>
      </AppDialog>
    </>
  )
}
