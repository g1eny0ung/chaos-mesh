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
import messages from '@/i18n/messages'
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleEllipsisIcon,
  CircleMinusIcon,
  CirclePlayIcon,
  CircleStopIcon,
} from 'lucide-react'
import type { IntlShape } from 'react-intl'

import { actionLabel } from '@/components/AutoForm/fieldMessages'

export const stepStates = {
  Running: { label: 'status.running', color: 'primary', Icon: CirclePlayIcon },
  Succeed: { label: 'status.finished', color: 'success', Icon: CircleCheckIcon },
  Failed: { label: 'status.failed', color: 'danger', Icon: CircleAlertIcon },
  Aborted: { label: 'workflow.aborted', color: 'warning', Icon: CircleStopIcon },
  Skipped: { label: 'workflow.skipped', color: 'neutral', Icon: CircleMinusIcon },
  Pending: { label: 'workflow.pending', color: 'neutral', Icon: CircleEllipsisIcon },
} as const

export const fitOptions = { minZoom: 0.01, maxZoom: 1, padding: '16px' as const }

export function manualFitOptions() {
  return {
    ...fitOptions,
    duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 360,
    interpolate: 'linear' as const,
  }
}

export const functionalNodes = ['Serial', 'Parallel', 'Suspend', 'StatusCheck'] as const
export const workflowNodeDragType = 'workflow-node'

export function matchesAction(intl: IntlShape, action: string, query: string) {
  return (
    action.toLowerCase().includes(query) ||
    actionLabel(intl, action).toLowerCase().includes(query) ||
    actionLabel(messages.en, action).toLowerCase().includes(query)
  )
}

export function nodeLabel(kind: string) {
  return 'newWorkflow.node.' + kind.charAt(0).toLowerCase() + kind.slice(1)
}

export function flowLabels(intl: IntlShape) {
  const t = (id: string) => intl.formatMessage({ id })
  return {
    'node.a11yDescription.default': t('workflow.selectNode'),
    'node.a11yDescription.keyboardDisabled': t('workflow.moveNode'),
    'node.a11yDescription.ariaLiveMessage': ({ x, y }: { x: number; y: number }) =>
      intl.formatMessage({ id: 'workflow.moved' }, { x, y }),
    'edge.a11yDescription.default': t('workflow.selectEdge'),
    'minimap.ariaLabel': t('workflow.map'),
    'handle.ariaLabel': t('workflow.handle'),
  }
}
