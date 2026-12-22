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
import type { CoreKubeObjectMeta } from '@/openapi/index.schemas'

export function workflowRunMetadata(metadata: CoreKubeObjectMeta | undefined, source: 'import' | 'rerun') {
  const { annotations, ...rest } = metadata ?? {}
  if (!annotations) return rest

  // A manual run must not count toward the original schedule's concurrency or history limits.
  const copy = { ...annotations }
  if (copy['chaos-mesh.org/schedule-run-started-at']) {
    delete copy['chaos-mesh.org/schedule-run-started-at']
    const labels = { ...rest.labels }
    delete labels['managed-by']
    if (Object.keys(labels).length) rest.labels = labels
    else delete rest.labels
  }
  delete copy['workflow.chaos-mesh.org/abort']
  if (source === 'import') delete copy['kubectl.kubernetes.io/last-applied-configuration']
  return Object.keys(copy).length ? { ...rest, annotations: copy } : rest
}
