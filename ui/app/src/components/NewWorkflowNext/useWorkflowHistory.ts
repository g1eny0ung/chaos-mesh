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
import { useCallback, useState } from 'react'

import { useInitialWorkflow } from './useWorkflowFromTemplate'
import type { WorkflowGraph } from './utils/convert'

interface History {
  graph: WorkflowGraph
  past: WorkflowGraph[]
  future: WorkflowGraph[]
  fit: number
}

const initial: History = {
  graph: { nodes: [], edges: [], templates: {}, metadata: {} },
  past: [],
  future: [],
  fit: 0,
}

export function useWorkflowHistory() {
  const graph = useInitialWorkflow()
  const [state, setState] = useState(() => (graph ? { ...initial, graph } : initial))

  // Selection, measurements and pointer movement should not fill the undo stack.
  const update = useCallback((change: (current: WorkflowGraph) => WorkflowGraph) => {
    setState((state) => ({ ...state, graph: change(state.graph) }))
  }, [])

  const commit = useCallback((graph: WorkflowGraph, fit = true) => {
    setState((state) => ({
      graph,
      past: [...state.past.slice(-49), state.graph],
      future: [],
      fit: state.fit + Number(fit),
    }))
  }, [])

  const undo = useCallback(() => {
    setState(({ graph, past, future, fit }) =>
      past.length
        ? { graph: past.at(-1)!, past: past.slice(0, -1), future: [...future, graph], fit: fit + 1 }
        : { graph, past, future, fit },
    )
  }, [])

  const redo = useCallback(() => {
    setState(({ graph, past, future, fit }) =>
      future.length
        ? { graph: future.at(-1)!, past: [...past, graph], future: future.slice(0, -1), fit: fit + 1 }
        : { graph, past, future, fit },
    )
  }, [])

  return {
    graph: state.graph,
    fit: state.fit,
    update,
    commit,
    undo,
    redo,
    canUndo: !!state.past.length,
    canRedo: !!state.future.length,
  }
}
