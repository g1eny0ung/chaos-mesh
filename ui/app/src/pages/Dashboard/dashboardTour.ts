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

const progressMessage = { id: 'dashboard.tutorial.progress' }

export function createDashboardTour(intl: IntlShape, onStepChange: (index: number) => void) {
  const slidePopover = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  const main = document.querySelector('main')
  const initialScrollTop = main?.scrollTop
  let previousPosition: DOMRect | undefined

  const description = (key: string) => intl.formatMessage({ id: `dashboard.tutorial.steps.${key}` })
  const sidebarStep = (key: string): DriveStep => ({
    element: `.tutorial-${key} .MuiListItemButton-root`,
    popover: {
      title: intl.formatMessage({ id: `${key}.title` }),
      description: description(key),
      side: 'right',
      align: 'center',
    },
  })

  const reveal = (element: Element) => element.scrollIntoView({ block: 'nearest' })
  const resize = new ResizeObserver(([entry]) => reveal(entry.target))
  const restoreScroll = () => {
    resize.disconnect()
    main?.scrollTo({ top: initialScrollTop })
  }
  const steps: DriveStep[] = [
    {
      element: '.dashboard-resources',
      onDeselected: restoreScroll,
      popover: {
        title: intl.formatMessage({ id: 'dashboard.title' }),
        description: description('dashboard'),
        side: 'bottom',
        align: 'center',
      },
    },
    {
      element: '.activity-timeline',
      allowedElements: '#timeline-range-options',
      onDeselected: restoreScroll,
      popover: {
        title: intl.formatMessage({ id: 'dashboard.timeline.title' }),
        description: description('timeline'),
        side: 'top',
        align: 'center',
      },
    },
    sidebarStep('workflows'),
    sidebarStep('schedules'),
    sidebarStep('experiments'),
    sidebarStep('events'),
    sidebarStep('archives'),
    {
      popover: {
        title: intl.formatMessage({ id: 'dashboard.tutorial.complete' }),
        description: description('end'),
      },
    },
  ]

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
    onDestroyed: (_element, _step, { reason, index }) => {
      onStepChange(reason === 'done' ? 0 : (index ?? 0))
    },
    onHighlightStarted: (element, _step, { state }) => {
      if (element && main?.contains(element)) {
        reveal(element)
        resize.observe(element)
      }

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
