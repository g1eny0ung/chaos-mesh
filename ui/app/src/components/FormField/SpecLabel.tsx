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
 */
import { type ReactNode, createContext, useContext } from 'react'
import { useIntl } from 'react-intl'

const ShowSpecKeys = createContext(false)

export function SpecFields({ children }: { children: ReactNode }) {
  const { locale } = useIntl()
  return <ShowSpecKeys.Provider value={locale === 'zh'}>{children}</ShowSpecKeys.Provider>
}

// Form-only names that don't match the key written to the resource.
const specKeys: Record<string, string> = {
  ruleName: 'name',
  requestHeaders: 'headers',
  'replace.bodyEncoding': '',
}

export function SpecLabel({ name, children }: { name?: string; children: ReactNode }) {
  const showKeys = useContext(ShowSpecKeys)
  if (!showKeys || !name) return children
  const key = specKeys[name] ?? name.slice(name.lastIndexOf('.') + 1)
  if (!key || children === key) return children

  return (
    <span style={{ overflowWrap: 'anywhere' }}>
      {children}
      <span style={{ fontSize: '0.9em', fontWeight: 400, opacity: 0.8 }}>（{key}）</span>
    </span>
  )
}
