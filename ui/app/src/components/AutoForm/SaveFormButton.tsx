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
import { Button } from '@mui/joy'
import { useEffect, useRef } from 'react'
import { useFormState } from 'react-hook-form'

import { T } from '@/components/T'

export default function SaveFormButton({ label, disabled }: { label: string; disabled?: boolean }) {
  const { isSubmitting, submitCount } = useFormState()
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (isSubmitting || !submitCount) return
    // An invalid field may be above the visible part of a long form.
    const field = button.current?.form?.querySelector<HTMLElement>(
      '.Mui-error :is(input:not([type="hidden"]), textarea, [role="combobox"])',
    )
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: 'center' })
  }, [isSubmitting, submitCount])
  return (
    <Button ref={button} type="submit" size="sm" loading={isSubmitting} disabled={disabled}>
      <T id={label} />
    </Button>
  )
}
