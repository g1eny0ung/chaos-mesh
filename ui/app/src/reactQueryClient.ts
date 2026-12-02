/*
 * Copyright 2023 Chaos Mesh Authors.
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
import { isPrivilegeError } from '@/api/queryUtils'
import { useComponentStore } from '@/zustand/component'
import { MutationCache, QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { createElement } from 'react'
import { FormattedMessage } from 'react-intl'

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: Record<string, unknown> & { permissionErrorToast?: string | false }
  }
}

export function showActionPermissionError(error: unknown, messageId = 'common.actionPermissionDenied') {
  if (isAxiosError<{ type?: string }>(error) && isPrivilegeError(error.response?.data?.type)) {
    useComponentStore.getState().actions.setAlert({
      type: 'error',
      message: createElement(FormattedMessage, { id: messageId }),
    })
  }
}

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _onMutateResult, mutation) => {
      const messageId = mutation.meta?.permissionErrorToast
      if (messageId !== false) showActionPermissionError(error, messageId)
    },
  }),
})

export default queryClient
