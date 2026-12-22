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
import styles from '@/icons.module.css'
import MicrosoftAzureIcon from '@thesvg/react/microsoft-azure'
import { useId } from 'react'

export default function AzureIcon() {
  const id = useId()
  return (
    <svg className={styles.brand} aria-hidden viewBox="0 0 24 24">
      <mask id={id}>
        <MicrosoftAzureIcon className={styles.azure} />
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  )
}
