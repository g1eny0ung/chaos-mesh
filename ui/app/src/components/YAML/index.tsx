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
import { useComponentActions } from '@/zustand/component'
import FileOpenIcon from '@mui/icons-material/FileOpen'
import Button from '@mui/joy/Button'
import type { ButtonProps as JoyButtonProps } from '@mui/joy/Button'
import { useEffect, useRef, useState } from 'react'

import { T } from '@/components/T'

interface YAMLProps {
  callback: (source: string, signal: AbortSignal) => void | Promise<void>
  ButtonProps?: JoyButtonProps
}

const YAML: ReactFCWithChildren<YAMLProps> = ({ children, callback, ButtonProps }) => {
  const [loading, setLoading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const upload = useRef<AbortController | null>(null)

  useEffect(() => () => upload.current?.abort(), [])

  const { setAlert } = useComponentActions()

  const handleUploadYAML = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    input.value = ''
    upload.current?.abort()
    const controller = new AbortController()
    upload.current = controller
    setLoading(true)

    try {
      const source = await file.text()
      if (controller.signal.aborted) return

      await callback(source, controller.signal)
      if (controller.signal.aborted) return

      setAlert({ type: 'success', message: <T id="confirm.success.load" /> })
    } catch (error) {
      if (controller.signal.aborted) return

      setAlert({
        type: 'error',
        message: error instanceof Error && error.message ? error.message : <T id="common.fileLoadFailed" />,
      })
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <>
      <Button
        variant="outlined"
        size="sm"
        startDecorator={<FileOpenIcon />}
        {...ButtonProps}
        type="button"
        loading={loading}
        onClick={() => fileInput.current?.click()}
      >
        {children || <T id="common.upload" />}
      </Button>
      <input ref={fileInput} type="file" accept=".yaml,.yml" hidden onChange={handleUploadYAML} />
    </>
  )
}

export default YAML
