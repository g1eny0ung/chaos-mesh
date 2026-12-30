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
import { useMemo, useSyncExternalStore } from 'react'

export default function useMediaQuery(query: string) {
  const { subscribe, getSnapshot } = useMemo(() => {
    const media = window.matchMedia(query)
    return {
      subscribe(listener: () => void) {
        media.addEventListener('change', listener)
        return () => media.removeEventListener('change', listener)
      },
      getSnapshot: () => media.matches,
    }
  }, [query])

  return useSyncExternalStore(subscribe, getSnapshot)
}
