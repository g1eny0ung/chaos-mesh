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
 *
 */
import { type DriveStep, driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import type { IntlShape } from 'react-intl'

import './dashboard-tour.css'

const sidebarSteps = ['dashboard', 'workflows', 'schedules', 'experiments', 'events', 'archives']
const progressMessage = { id: 'dashboard.tutorial.progress' }

export function createDashboardTour(
  intl: IntlShape,
  onStepChange: (index: number) => void,
  onCloseButtonChange: (button: HTMLButtonElement | null) => void,
) {
  const slidePopover = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  let previousPosition: DOMRect | undefined
  const steps = [...sidebarSteps, 'end'].map<DriveStep>((key) => ({
    element: key === 'end' ? undefined : `.tutorial-${key} .MuiListItemButton-root`,
    popover: {
      title: intl.formatMessage({ id: key === 'end' ? 'dashboard.tutorial.complete' : `${key}.title` }),
      description: intl.formatMessage({ id: `dashboard.tutorial.steps.${key}` }),
      side: 'right',
      align: 'center',
    },
  }))

  return driver({
    steps,
    popoverClass: 'dashboard-tutorial',
    animate: false,
    stagePadding: 10,
    stageRadius: 12,
    popoverOffset: 12,
    showProgress: true,
    progressText: intl.formatMessage(progressMessage, { current: '{{current}}', total: '{{total}}' }),
    prevBtnText: intl.formatMessage({ id: 'dashboard.tutorial.previous' }),
    nextBtnText: intl.formatMessage({ id: 'dashboard.tutorial.next' }),
    doneBtnText: intl.formatMessage({ id: 'dashboard.tutorial.finish' }),
    closeBtnLabel: intl.formatMessage({ id: 'common.close' }),
    onDestroyed: (_element, _step, { reason }) => {
      onCloseButtonChange(null)
      if (reason === 'done') {
        onStepChange(0)
      }
    },
    onHighlightStarted: (_element, _step, { state }) => {
      if (slidePopover) {
        previousPosition = state.popover?.wrapper.getBoundingClientRect()
      }
    },
    onPopoverPositioned: ({ wrapper }) => {
      if (!previousPosition) {
        return
      }

      const currentPosition = wrapper.getBoundingClientRect()
      const x = previousPosition.left - currentPosition.left
      const y = previousPosition.top - currentPosition.top
      previousPosition = undefined

      if (x || y) {
        wrapper.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
          duration: 300,
          easing: 'ease',
        })
      }
    },
    onPopoverRender: (popover, { index = 0 }) => {
      if (popover.closeButton.firstChild instanceof Text) {
        popover.closeButton.firstChild.remove()
      }
      onCloseButtonChange(popover.closeButton)

      onStepChange(index)
      const current = index + 1

      const number = document.createElement('span')
      number.className = 'dashboard-tutorial-number'
      number.textContent = intl.formatNumber(current)
      number.setAttribute('aria-hidden', 'true')
      popover.title.before(number)

      const progressBar = document.createElement('progress')
      progressBar.className = 'dashboard-tutorial-progress'
      progressBar.max = steps.length
      progressBar.value = current
      progressBar.setAttribute('aria-label', intl.formatMessage(progressMessage, { current, total: steps.length }))
      popover.footer.before(progressBar)
    },
  })
}
