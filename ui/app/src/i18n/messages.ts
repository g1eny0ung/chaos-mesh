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
import { useSystemStore } from '@/zustand/system'
import { flatten } from 'flat'
import { createIntl } from 'react-intl'

import en from './en.json'
import zh from './zh.json'

function createMessages(locale: string, messages: Record<string, unknown>) {
  return createIntl({ locale, defaultLocale: 'en', messages: flatten(messages) as Record<string, string> })
}

const messages: Record<string, ReturnType<typeof createIntl>> = {
  en: createMessages('en', en),
  zh: createMessages('zh', zh),
}

// Form schemas and import handlers run outside React. Resolve the language at call time.
export function translate(id: string, values?: Record<string, string | number>) {
  return messages[useSystemStore.getState().lang].formatMessage({ id }, values)
}

export default messages
