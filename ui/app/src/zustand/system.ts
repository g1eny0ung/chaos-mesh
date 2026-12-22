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
import useMediaQuery from '@mui/material/useMediaQuery'
import { create } from 'zustand'
import { combine } from 'zustand/middleware'

import LS from '@/lib/localStorage'

export type SystemTheme = 'auto' | 'light' | 'dark'
export type ResolvedSystemTheme = Exclude<SystemTheme, 'auto'>

const getInitialTheme = (): SystemTheme => {
  const storedTheme = LS.get('theme')

  return storedTheme === 'auto' || storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : 'auto'
}

export const useSystemStore = create(
  combine({ theme: getInitialTheme(), lang: LS.get('lang') || 'en' }, (set) => ({
    actions: {
      setTheme: (theme: SystemTheme) => {
        set({ theme })
        LS.set('theme', theme)
      },
      setLang: (lang: string) => {
        set({ lang })
        LS.set('lang', lang)
      },
    },
  })),
)

export const useSystemActions = () => useSystemStore((state) => state.actions)

export const useResolvedTheme = (): ResolvedSystemTheme => {
  const theme = useSystemStore((state) => state.theme)
  const browserTheme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light'

  return theme === 'auto' ? browserTheme : theme
}
