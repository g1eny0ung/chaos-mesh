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
import experiments, { type ExperimentKind } from '@/chaosForms/experiments'
import type { V1alpha1Template } from '@/openapi/index.schemas'

interface ExperimentDefinition {
  workflowField: string | null
  scheduleField: string | null
  scheduledNodeField: string | null
  hasSelector: boolean
  hasDuration: boolean
  hasAction: boolean
  actions: readonly string[]
}

export function experimentDefinition(kind: string): ExperimentDefinition | undefined {
  return Object.hasOwn(experiments, kind) ? experiments[kind as ExperimentKind] : undefined
}

// A Schedule wraps the experiment one level deeper than a direct workflow node.
export function workflowExperiment(template: V1alpha1Template) {
  const { templateType } = template
  const schedule = templateType === 'Schedule' ? template.schedule : undefined
  const kind = schedule?.type ?? templateType ?? ''
  const definition = experimentDefinition(kind)
  const field = schedule ? definition?.scheduledNodeField : definition?.workflowField
  const spec = field ? ((schedule ?? template) as Record<string, any>)[field] : undefined
  return { kind, field, spec }
}
