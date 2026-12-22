/*
 * Copyright 2025 Chaos Mesh Authors.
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
import { createContext, useContext } from 'react'
import type { FieldValues } from 'react-hook-form'
import { createStore, useStore } from 'zustand'
import { combine } from 'zustand/middleware'

import type { KubernetesKind } from '@/components/AutoForm/kubernetesActionForm'

export type Env = 'k8s' | 'physic'
export type KindAction = [KubernetesKind | 'PhysicalMachineChaos' | '', string]

interface Draft {
  env: Env
  kindAction: KindAction
  spec: FieldValues
  basic: FieldValues
}

function emptyDraft(env: Env = 'k8s'): Draft {
  return { env, kindAction: [env === 'physic' ? 'PhysicalMachineChaos' : '', ''], spec: {}, basic: {} }
}

export const createExperimentStore = () =>
  createStore(
    combine({ ...emptyDraft(), externalRevision: 0, step1: false, step2: false }, (set) => ({
      actions: {
        editTarget: () => set({ step1: false }),
        confirmTarget: (spec: FieldValues) => set({ spec, step1: true }),
        editConfiguration: () => set({ step2: false }),
        confirmConfiguration: (basic: FieldValues) => set({ basic, step2: true }),
        setEnv: (env: Env) => set({ ...emptyDraft(env), step1: false, step2: false }),
        setKindAction: (kindAction: KindAction, remoteCluster?: string) =>
          set({ kindAction, spec: remoteCluster ? { remoteCluster } : {}, step2: false }),
        setExternalExp: (draft: Draft) =>
          set((state) => ({ ...draft, externalRevision: state.externalRevision + 1, step1: false, step2: false })),
        reset: () => set({ ...emptyDraft(), step1: false, step2: false }),
      },
    })),
  )

const experimentDraft = createExperimentStore()
export const ExperimentStoreContext = createContext(experimentDraft)
type State = ReturnType<typeof experimentDraft.getState>

export function useExperimentStore(): State
export function useExperimentStore<T>(select: (state: State) => T): T
export function useExperimentStore(select: (state: State) => unknown = (state) => state) {
  return useStore(useContext(ExperimentStoreContext), select)
}

export const useExperimentActions = () => useExperimentStore((state) => state.actions)
