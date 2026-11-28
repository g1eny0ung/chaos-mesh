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
import { useComponentActions } from '@/zustand/component'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import type { Driver } from 'driver.js'
import { createElement, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useIntl } from 'react-intl'

export default function useDashboardTour() {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const [closeButton, setCloseButton] = useState<HTMLButtonElement | null>(null)
  const tour = useRef<Driver | null>(null)
  const lastStep = useRef(0)
  const pending = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      pending.current?.abort()
      tour.current?.destroy()
    },
    [],
  )

  const startTour = async () => {
    if (pending.current || tour.current?.isActive()) {
      return
    }

    const request = new AbortController()
    pending.current = request

    try {
      const { createDashboardTour } = await import('./dashboardTour')
      if (request.signal.aborted) {
        return
      }

      tour.current = createDashboardTour(
        intl,
        (index) => {
          lastStep.current = index
        },
        setCloseButton,
      )
      tour.current.drive(lastStep.current)
    } catch {
      if (!request.signal.aborted) {
        setAlert({ type: 'error', message: intl.formatMessage({ id: 'dashboard.tutorial.loadFailed' }) })
      }
    } finally {
      pending.current = null
    }
  }

  return {
    startTour,
    closeIcon: closeButton ? createPortal(createElement(CloseRoundedIcon, { fontSize: 'inherit' }), closeButton) : null,
  }
}
