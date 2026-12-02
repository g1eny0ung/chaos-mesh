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
import { data } from '@/formik/PhysicalMachineChaos'
import { type FormikValues, useFormikContext } from 'formik'

import { type AtomFormData, renderForm } from './fields'
import { hostActionFields } from './hostActionForm'

export function HostActionFields({
  action,
  includeRemoteCluster = false,
}: {
  action: string
  includeRemoteCluster?: boolean
}) {
  const props = useFormikContext<FormikValues>()
  const fields = hostActionFields(action).map((field) => {
    if (action === 'jvm-rule-data' && field.label === 'rule-data') return { ...field, field: 'textarea' as const }
    if (field.field === 'numbers') return { ...field, field: 'label' as const }
    return field
  })
  return (
    <>
      {renderForm(fields, props, action)}
      {includeRemoteCluster &&
        renderForm(data.filter(({ label }) => label === 'remoteCluster') as AtomFormData[], props)}
    </>
  )
}
