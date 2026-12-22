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
import { translate } from '@/i18n/messages'
import type { V1ObjectMeta } from '@/openapi/index.schemas'
import { isPlainObject, omit } from 'lodash'

const serverMetadata = [
  'uid',
  'resourceVersion',
  'generation',
  'creationTimestamp',
  'deletionTimestamp',
  'deletionGracePeriodSeconds',
  'managedFields',
  'selfLink',
]
const metadataFields = ['name', 'namespace', 'labels', 'annotations']

const dnsLabel = '[a-z0-9](?:[-a-z0-9]*[a-z0-9])?'
const namePattern = new RegExp(`^${dnsLabel}(?:\\.${dnsLabel})*$`)
const namespacePattern = new RegExp(`^${dnsLabel}$`)

export function isResourceName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= 253 && namePattern.test(name)
}

type Metadata = Pick<V1ObjectMeta, 'name' | 'namespace' | 'labels' | 'annotations'>

// Only retain fields that can be reused when creating a new resource.
export function readResourceMetadata(value: unknown): Metadata {
  if (!isPlainObject(value)) throw new Error(`metadata: ${translate('yamlImport.object')}`)
  const metadata: Metadata = omit(value as V1ObjectMeta, serverMetadata)
  for (const key of Object.keys(metadata)) {
    if (!metadataFields.includes(key)) throw new Error(`metadata.${key}: ${translate('yamlImport.unsupported')}`)
  }
  const { name, namespace } = metadata
  if (name !== undefined && !isResourceName(name)) throw new Error(`metadata.name: ${translate('yamlImport.name')}`)
  if (
    namespace !== undefined &&
    (typeof namespace !== 'string' || namespace.length > 63 || !namespacePattern.test(namespace))
  ) {
    throw new Error(`metadata.namespace: ${translate('yamlImport.namespace')}`)
  }
  for (const key of ['labels', 'annotations'] as const) {
    const fields = metadata[key]
    if (fields === undefined) continue
    if (!isPlainObject(fields)) throw new Error(`metadata.${key}: ${translate('yamlImport.object')}`)
    for (const [field, item] of Object.entries(fields)) {
      if (typeof item !== 'string')
        throw new Error(`metadata.${key}.${field}: ${translate('yamlImport.type', { type: 'string' })}`)
    }
  }
  return metadata
}
