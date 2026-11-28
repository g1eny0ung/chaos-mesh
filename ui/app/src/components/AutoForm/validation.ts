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
import { type AnyObjectSchema, array, object, string } from 'yup'

import { SpecialTemplateType } from '@/components/NewWorkflowNext/utils/convert'
import { scopeSchema } from '@/components/Scope/schema'

import { experimentDefinition } from '@/lib/experimentCatalog'

import { Belong } from './data'
import { hostActionSchema } from './hostActionForm'
import { kubernetesActionSchema } from './kubernetesValidation'

export function hostScopeSchema(useSelector: boolean) {
  return object({
    ...(useSelector
      ? { selector: scopeSchema('physic') }
      : { address: array().of(string().trim().required()).min(1, 'Enter at least one host address.').required() }),
    value: string().when('mode', ([mode], schema) => {
      if (mode === 'fixed') {
        return schema
          .required('Enter a host count.')
          .matches(/^\d+$/, 'Enter a positive whole number.')
          .test('positive-count', 'Enter a positive whole number.', (value) => Number(value) > 0)
      }
      if (mode === 'fixed-percent' || mode === 'random-max-percent') {
        return schema
          .required('Enter a percentage.')
          .matches(/^\d+$/, 'Enter a whole percentage from 1 to 100.')
          .test(
            'percentage',
            'Enter a whole percentage from 1 to 100.',
            (value) => Number(value) > 0 && Number(value) <= 100,
          )
      }
      return schema
    }),
  })
}

export function isInstant(kind: string, action?: string) {
  if (kind === 'PodChaos' && (action === 'pod-kill' || action === 'container-kill')) {
    return true
  }

  return false
}

const workflowNodeInfoSchema = (kind: string, action?: string) => ({
  name: string().trim().required(),
  ...(!isInstant(kind, action) && { deadline: string().trim().required() }),
})

function isHttpUrl(value?: string) {
  if (!value || !/^https?:\/\/\S+$/i.test(value)) {
    return false
  }

  try {
    return Boolean(new URL(value).hostname)
  } catch {
    return false
  }
}

function isStatusCodeOrRange(value?: string) {
  const codes = value?.split('-')

  return (
    !!codes &&
    codes.length <= 2 &&
    codes.every((code) => /^\+?\d+$/.test(code) && Number(code) > 0 && Number(code) < 1000)
  )
}

const workflowSchema = (kind: string, action?: string, useHostSelector = true) => {
  if (kind === SpecialTemplateType.StatusCheck) {
    return object({
      ...workflowNodeInfoSchema(kind, action),
      statusCheck: object({
        http: object({
          url: string()
            .required('Enter an HTTP or HTTPS URL.')
            .test('http-url', 'Enter a valid HTTP or HTTPS URL.', isHttpUrl),
          criteria: object({
            statusCode: string()
              .required('Enter an expected status code.')
              .test('status-code', 'Enter a status code or range, such as 200-299.', isStatusCodeOrRange),
          }),
        }),
      }),
    })
  }

  if (kind === 'PhysicalMachineChaos' && action) {
    return object(workflowNodeInfoSchema(kind, action))
      .concat(hostActionSchema(action))
      .concat(hostScopeSchema(useHostSelector))
  }

  if (kind === 'Suspend') return null

  const scopeRequired = experimentDefinition(kind)?.hasSelector === true
  const nodeSchema: AnyObjectSchema = object({
    ...(scopeRequired && { selector: scopeSchema('k8s') }),
    ...workflowNodeInfoSchema(kind, action),
  })
  const parameters = kubernetesActionSchema(kind, action)
  return parameters ? nodeSchema.concat(parameters) : nodeSchema
}

export function chooseSchemaByBelong(belong: Belong, kind: string, action?: string, useHostSelector = true) {
  switch (belong) {
    case Belong.Workflow:
      return workflowSchema(kind, action, useHostSelector)
  }
}
