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
import { translate } from '@/i18n/messages'
import { useComponentStore } from '@/zustand/component'
import copy from 'copy-text-to-clipboard'

export async function copyText(
  text: string,
  { target, notifySuccess = true }: { target?: HTMLElement; notifySuccess?: boolean } = {},
): Promise<boolean> {
  let copied: boolean
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      copied = true
    } else {
      copied = copy(text, { target })
    }
  } catch {
    copied = false
  }

  if (!copied || notifySuccess) {
    useComponentStore.getState().actions.setAlert({
      type: copied ? 'success' : 'error',
      message: translate(copied ? 'common.copied' : 'common.copyFailed'),
    })
  }
  return copied
}
