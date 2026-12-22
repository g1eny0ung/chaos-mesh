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
import type { Env } from '@/zustand/experiment'
import { z } from 'zod'

import { experimentDurationSchema, resourceNameSchema } from '@/components/AutoForm/validation'
import { schema as scheduleSchema } from '@/components/Schedule/types'
import { scopeSchema } from '@/components/Scope/schema'

const data = {
  metadata: {
    name: '',
    namespace: '',
    labels: [],
    annotations: [],
  },
  spec: {
    selector: {
      namespaces: [],
    },
    mode: 'all',
    value: undefined,
    address: [],
    duration: '',
  },
}

export const schema = (options: {
  env: Env
  scopeDisabled: boolean
  useHostSelector: boolean
  scheduled: boolean
  durationRequired: boolean
}) => {
  const { env, scopeDisabled, scheduled, durationRequired, useHostSelector } = options
  const settings = z.object({
    duration: experimentDurationSchema(env === 'physic', durationRequired),
    ...(scheduled && scheduleSchema),
  })

  return z.object({
    metadata: z.object({ name: resourceNameSchema }),
    spec: scopeDisabled ? settings : settings.and(scopeSchema(env, undefined, useHostSelector)),
  })
}

export default data
