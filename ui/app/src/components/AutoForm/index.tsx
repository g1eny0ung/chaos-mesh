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
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { useSettingStore } from '@/zustand/setting'
import { Checkbox, Divider, FormControl, FormHelperText, Option, Stack, Typography } from '@mui/joy'
import { Form, Formik } from 'formik'
import type { FormikConfig, FormikValues } from 'formik'

import { SelectField, Submit } from '@/components/FormField'
import { SpecialTemplateType } from '@/components/NewWorkflowNext/utils/convert'
import ScheduleFields from '@/components/Schedule/ScheduleFields'
import Scope from '@/components/Scope'
import { T } from '@/components/T'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { usesPhysicalMachineSelector } from '@/lib/physicalMachineSpec'
import { concatKindAction } from '@/lib/utils'

import { HostActionFields } from './HostActionFields'
import Info from './Info'
import { KubernetesActionFields } from './KubernetesActionFields'
import StatusCheckFields from './StatusCheckFields'
import {
  Belong,
  removeScheduleValues,
  scheduleInitialValues,
  scopeInitialValues,
  workflowNodeInfoInitialValues,
} from './data'
import { hostActionInitialValues, hostActionSchema } from './hostActionForm'
import { kubernetesActionForm } from './kubernetesActionForm'
import { validateKubernetesAction } from './kubernetesValidation'
import { chooseSchemaByBelong } from './validation'

export interface AutoFormProps {
  belong?: Belong
  id?: uuid
  kind: string // e.g. 'PodChaos'
  act?: string // e.g. 'pod-failure'
  formikProps: Partial<Pick<FormikConfig<FormikValues>, 'initialValues' | 'onSubmit'>>
}

const emptyNamespaces: string[] = []

const AutoForm: ReactFCWithChildren<AutoFormProps> = ({
  belong = Belong.Experiment,
  id,
  kind,
  act: action,
  formikProps,
}) => {
  const kindAction = concatKindAction(kind, action)

  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const isHost = kind === 'PhysicalMachineChaos'
  const hasHostSelector = usesPhysicalMachineSelector(formikProps.initialValues ?? {}, useNewPhysicalMachine)
  const isFunctionalNode = Object.values(SpecialTemplateType).some((type) => type === kind)
  const isStatusCheck = kind === SpecialTemplateType.StatusCheck
  const definition = experimentDefinition(kind)
  const hasTargetScope = definition?.hasSelector === true

  const kubernetesForm =
    !isHost && !isFunctionalNode ? kubernetesActionForm(kind, action, formikProps.initialValues) : undefined
  const initialValues: FormikValues = {
    id,
    kind,
    action,
    ...(isStatusCheck && {
      statusCheck: { type: 'HTTP', http: { url: '', criteria: { statusCode: '200' } } },
    }),
    ...(hasTargetScope && scopeInitialValues({ hasSelector: !isHost || hasHostSelector })),
    ...(isHost && !hasHostSelector && { address: [] }),
    ...(belong === Belong.Workflow && { ...workflowNodeInfoInitialValues, templateType: kind }),
    ...(kubernetesForm?.initial ?? formikProps.initialValues),
    ...(isHost &&
      action && {
        remoteCluster: formikProps.initialValues?.remoteCluster ?? '',
        ...hostActionInitialValues(action, formikProps.initialValues),
      }),
  }

  const { data: namespaces = emptyNamespaces } = useGetCommonChaosAvailableNamespaces({
    query: {
      enabled: !!initialValues.selector,
      staleTime: Stale.DAY,
    },
  })

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      validationSchema={chooseSchemaByBelong(belong, kind, action, hasHostSelector)}
      validate={kubernetesForm ? (values) => validateKubernetesAction(kind, values) : undefined}
      onSubmit={(values, helpers) =>
        formikProps.onSubmit!(isHost && action ? hostActionSchema(action).cast(values) : values, helpers)
      }
    >
      {(props) => {
        const scheduled = Boolean(props.values.scheduled)

        return (
          <Form>
            <Stack spacing={1.5}>
              <Typography
                component="h6"
                level="title-lg"
                sx={{
                  fontWeight: 'bold',
                }}
              >
                {isStatusCheck ? 'Status Check' : kindAction}
              </Typography>
              {action && (
                <SelectField
                  name="action"
                  label="action"
                  helperText="The action of the experiment. Automatic filling."
                  disabled
                >
                  <Option value={action}>{action}</Option>
                </SelectField>
              )}
              {isStatusCheck ? (
                <StatusCheckFields />
              ) : isHost && action ? (
                <HostActionFields action={action} includeRemoteCluster />
              ) : kubernetesForm ? (
                <KubernetesActionFields form={kubernetesForm} />
              ) : null}
              {hasTargetScope && (
                <>
                  <Divider />
                  <Typography component="h6" level="title-lg">
                    <T id="newE.sections.targetScope" />
                  </Typography>
                  <Scope
                    env={isHost ? 'physic' : 'k8s'}
                    kind={kind}
                    namespaces={namespaces}
                    useHostSelector={hasHostSelector}
                    autoSelectNamespace={!isHost || !formikProps.initialValues}
                  />
                  <Divider />
                </>
              )}
              <Info belong={belong} kind={kind} action={action} />
              {definition?.scheduledNodeField && (
                <>
                  <FormControl>
                    <Checkbox
                      size="sm"
                      label="Scheduled"
                      checked={scheduled}
                      onChange={(event) => {
                        props.setValues(
                          event.target.checked
                            ? {
                                ...scheduleInitialValues,
                                ...props.values,
                                scheduled: true,
                              }
                            : removeScheduleValues(props.values),
                        )
                      }}
                    />
                    <FormHelperText>{`Check the box to convert ${kindAction} into a Schedule.`}</FormHelperText>
                  </FormControl>
                  {scheduled && <ScheduleFields />}
                </>
              )}
              <Submit />
            </Stack>
          </Form>
        )
      }}
    </Formik>
  )
}

export default AutoForm
