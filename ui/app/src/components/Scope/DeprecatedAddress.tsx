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
import { getIn, useFormikContext } from 'formik'

import { LabelField } from '@/components/FormField'
import i18n from '@/components/T'

const DeprecatedAddress = ({ name = 'spec.address' }: { name?: string }) => {
  const { errors, touched } = useFormikContext()

  return (
    <LabelField
      name={name}
      label={i18n('physic.address')}
      helperText={getIn(touched, name) && getIn(errors, name) ? getIn(errors, name) : i18n('physic.addressHelper')}
      error={getIn(errors, name) && getIn(touched, name) ? true : false}
    />
  )
}

export default DeprecatedAddress
