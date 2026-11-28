/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { useGetCommonChaosAvailableNamespaces, usePostWorkflows } from '@/openapi'
import type { V1alpha1Workflow } from '@/openapi/index.schemas'
import { useSettingStore } from '@/zustand/setting'
import { useWorkflowActions } from '@/zustand/workflow'
import { Box, Button, Divider, Option, Stack, Typography } from '@mui/joy'
import { Form, Formik } from 'formik'
import * as yaml from 'js-yaml'
import { lazy, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import * as Yup from 'yup'

import AppDialog from '@/components/AppDialog'
import { SelectField, Submit, TextField } from '@/components/FormField'
import FormikEffect from '@/components/FormikEffect'
import { T } from '@/components/T'

import { loadYaml } from '@/lib/yaml'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

const validationSchema = Yup.object({
  name: Yup.string().trim().required(),
  namespace: Yup.string().trim().required(),
  deadline: Yup.string().trim().required(),
})

export interface WorkflowBasic {
  name: string
  namespace: string
  deadline: string
}

interface SubmitWorkflowProps {
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
  workflow: string
}

export default function SubmitWorkflow({ open, setOpen, workflow }: SubmitWorkflowProps) {
  const navigate = useNavigate()
  const entryDeadline = useMemo(() => {
    const { spec } = loadYaml(workflow) as V1alpha1Workflow
    return spec?.templates?.find((template) => template.name === spec.entry)?.deadline ?? ''
  }, [workflow])

  const [data, setData] = useState(workflow)
  const [workflowBasic, setWorkflowBasic] = useState<WorkflowBasic>({
    name: '',
    namespace: '',
    deadline: '',
  })

  const debugMode = useSettingStore((state) => state.debugMode)
  const resetWorkflow = useWorkflowActions().resetWorkflow

  useEffect(() => {
    setData(workflow)
  }, [workflow])

  useEffect(() => {
    setData((oldData) => {
      const { metadata, spec, ...rest } = loadYaml(oldData) as V1alpha1Workflow
      const { name, namespace, deadline } = workflowBasic
      const entry = spec?.templates?.find((template) => template.name === spec.entry)

      if (deadline && entry) {
        entry.deadline = deadline
      }

      return yaml.dump({ ...rest, metadata: { ...metadata, name, namespace }, spec })
    })
  }, [workflowBasic])

  const {
    data: namespaces = [],
    isFetching: fetchingNamespaces,
    isError: namespaceLoadFailed,
    refetch: refetchNamespaces,
  } = useGetCommonChaosAvailableNamespaces({
    query: { enabled: open, staleTime: Stale.DAY },
  })
  const noNamespaces = namespaces.length === 0
  const namespaceMessage = fetchingNamespaces
    ? 'newW.namespaceLoading'
    : namespaceLoadFailed
      ? 'newW.namespaceLoadFailed'
      : 'newW.noNamespaces'
  const { mutateAsync } = usePostWorkflows()

  const submitWorkflow = () => {
    const payload: any = loadYaml(data)

    if (debugMode) {
      console.info('submitWorkflow => payload', payload)

      return
    }

    mutateAsync({
      data: payload,
    })
      .then(() => {
        resetWorkflow()

        navigate('/workflows')
      })
      .catch(console.error)
  }

  return (
    <AppDialog
      open={open}
      onClose={() => setOpen(false)}
      title="Fill in the basic information and submit"
      modalDialogProps={{ sx: { width: 1024, height: 'min(768px, calc(100dvh - 32px))' } }}
    >
      <Stack spacing={3} direction={{ xs: 'column', md: 'row' }} sx={{ height: '100%', minHeight: 0 }}>
        <Box
          sx={{
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: '45%',
          }}
        >
          <Formik
            enableReinitialize
            initialValues={{
              name: '',
              namespace: '',
              deadline: entryDeadline,
            }}
            validationSchema={validationSchema}
            onSubmit={submitWorkflow}
          >
            {({ errors, touched }) => (
              <>
                <FormikEffect didUpdate={setWorkflowBasic} />
                <Form>
                  <Stack spacing={1.5}>
                    <TextField
                      name="name"
                      label={<T id="common.name" />}
                      helperText={errors.name && touched.name ? errors.name : <T id="newW.nameHelper" />}
                      error={errors.name && touched.name ? true : false}
                    />
                    <SelectField
                      name="namespace"
                      label={<T id="k8s.namespace" />}
                      disabled={noNamespaces}
                      helperText={
                        noNamespaces ? (
                          <span role="status">
                            <T id={namespaceMessage} />
                          </span>
                        ) : errors.namespace && touched.namespace ? (
                          errors.namespace
                        ) : (
                          <T id="newE.basic.resourceNamespaceHelper" />
                        )
                      }
                      error={errors.namespace && touched.namespace ? true : false}
                    >
                      {namespaces.map((n) => (
                        <Option key={n} value={n}>
                          {n}
                        </Option>
                      ))}
                    </SelectField>
                    {noNamespaces && namespaceLoadFailed && (
                      <Box>
                        <Button
                          type="button"
                          size="sm"
                          variant="outlined"
                          loading={fetchingNamespaces}
                          onClick={() => void refetchNamespaces()}
                        >
                          <T id="common.retry" />
                        </Button>
                      </Box>
                    )}
                    <TextField
                      name="deadline"
                      label={<T id="newW.node.deadline" />}
                      helperText={
                        errors.deadline && touched.deadline ? errors.deadline : <T id="newW.node.deadlineHelper" />
                      }
                      error={errors.deadline && touched.deadline ? true : false}
                    />
                    <Submit disabled={noNamespaces} />
                  </Stack>
                </Form>
              </>
            )}
          </Formik>
        </Box>
        <Divider orientation="vertical" sx={{ display: { xs: 'none', md: 'block' } }} />
        <Stack spacing={0.75} sx={{ flex: 1, minHeight: 0 }}>
          <Typography
            level="body-sm"
            sx={{
              fontWeight: 500,
            }}
          >
            Preview
          </Typography>
          <Box sx={{ width: '100%', flex: 1, minHeight: 0 }}>
            <YAMLEditor data={data} />
          </Box>
        </Stack>
      </Stack>
    </AppDialog>
  )
}
