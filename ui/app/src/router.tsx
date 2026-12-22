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
import Archives from '@/pages/Archives'
import Archive from '@/pages/Archives/Single'
import Auth from '@/pages/Auth'
import Dashboard from '@/pages/Dashboard'
import Experiments from '@/pages/Experiments'
import Experiment from '@/pages/Experiments/Single'
import PageNotFound from '@/pages/NotFound'
import Schedules from '@/pages/Schedules'
import Schedule from '@/pages/Schedules/Single'
import Settings from '@/pages/Settings'
import Workflows from '@/pages/Workflows'
import { Navigate, createHashRouter } from 'react-router'

import LoadingOverlay from '@/components/LoadingOverlay'
import TopContainer from '@/components/TopContainer'

const router = createHashRouter([
  {
    path: '/',
    Component: TopContainer,
    HydrateFallback: LoadingOverlay,
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        Component: Dashboard,
        handle: { title: 'dashboard.title' },
      },
      {
        path: 'workflows/new',
        lazy: { Component: async () => (await import('@/components/NewWorkflowNext')).default },
        handle: { title: 'newWorkflow.title' },
      },
      {
        path: 'workflows',
        Component: Workflows,
        handle: { title: 'workflows.title' },
      },
      {
        path: 'workflows/:uuid',
        lazy: { Component: async () => (await import('@/pages/Workflows/Single')).default },
      },
      {
        path: 'schedules/new',
        lazy: { Component: async () => (await import('@/pages/Schedules/New')).default },
        handle: { title: 'newSchedule.title' },
      },
      {
        path: 'schedules',
        Component: Schedules,
        handle: { title: 'schedules.title' },
      },
      {
        path: 'schedules/:uuid',
        Component: Schedule,
      },
      {
        path: 'templates',
        lazy: { Component: async () => (await import('@/pages/Templates')).default },
        handle: { title: 'templates.title' },
      },
      {
        path: 'experiments/new',
        lazy: { Component: async () => (await import('@/components/NewExperimentNext')).default },
        handle: { title: 'newExperiment.create' },
      },
      {
        path: 'experiments',
        Component: Experiments,
        handle: { title: 'experiments.title' },
      },
      {
        path: 'experiments/:uuid',
        Component: Experiment,
      },
      {
        path: 'events',
        lazy: { Component: async () => (await import('@/pages/Events')).default },
        handle: { title: 'events.title' },
      },
      {
        path: 'archives',
        Component: Archives,
        handle: { title: 'archives.title' },
      },
      {
        path: 'archives/:uuid',
        Component: Archive,
      },
      {
        path: 'auth',
        Component: Auth,
        handle: { title: 'auth.title' },
      },
      {
        path: 'settings',
        Component: Settings,
        handle: { title: 'settings.title' },
      },
      {
        path: '*',
        Component: PageNotFound,
        handle: { title: 'pageNotFound.title' },
      },
    ],
  },
])

export default router
