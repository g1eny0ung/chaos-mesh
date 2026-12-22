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
import type { TypesStatusCheckTemplateDetail } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { v4 as uuid } from 'uuid'

import type { WorkflowGraph } from './utils/convert'

// Only the opaque key goes into browser history. The HTTP request stays in memory.
let pending: { key: string; graph: WorkflowGraph } | undefined

export function useWorkflowFromTemplate() {
  const navigate = useNavigate()
  const { setAlert } = useComponentActions()
  const latest = useRef<string | null>(null)

  useEffect(
    () => () => {
      latest.current = null
    },
    [],
  )

  return async ({ name = '', namespace, spec }: TypesStatusCheckTemplateDetail) => {
    const key = uuid()
    latest.current = key
    try {
      const { workflowToFlow } = await import('./utils/import')
      if (latest.current !== key) return

      const graph = workflowToFlow({
        apiVersion: 'chaos-mesh.org/v1alpha1',
        kind: 'Workflow',
        metadata: { namespace },
        spec: {
          entry: name,
          templates: [{ name, templateType: 'StatusCheck', statusCheck: structuredClone(spec) }],
        },
      })
      pending = { key, graph }
      void navigate('/workflows/new', { state: { workflowKey: key } })
    } catch {
      if (latest.current === key) setAlert({ type: 'error', message: translate('statusCheckTemplates.loadFailed') })
    }
  }
}

export function useInitialWorkflow() {
  const { state } = useLocation()
  const initial = pending && pending.key === state?.workflowKey ? pending : undefined

  // Consume after mount so repeated renders cannot discard or reapply the initial graph.
  useEffect(() => {
    if (pending === initial) pending = undefined
  }, [initial])

  return initial?.graph
}
