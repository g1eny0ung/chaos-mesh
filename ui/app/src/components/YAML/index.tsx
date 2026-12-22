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
import { Alert, Box, Stack } from '@mui/joy'
import Button from '@mui/joy/Button'
import type { ButtonProps as JoyButtonProps } from '@mui/joy/Button'
import { FileUpIcon } from 'lucide-react'
import { lazy, useEffect, useRef, useState } from 'react'

import AppDialog from '@/components/AppDialog'
import { T } from '@/components/T'
import type { YAMLEditorHandle } from '@/components/YAMLEditor'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

interface YAMLProps {
  callback: (source: string, signal: AbortSignal) => void | Promise<void>
  ButtonProps?: JoyButtonProps
}

const YAML: ReactFCWithChildren<YAMLProps> = ({ children, callback, ButtonProps }) => {
  const [loading, setLoading] = useState(false)
  const [correction, setCorrection] = useState<{ source: string; message: string }>()
  const editor = useRef<YAMLEditorHandle>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const upload = useRef<AbortController | null>(null)

  useEffect(() => () => upload.current?.abort(), [])

  const { setAlert } = useComponentActions()

  const importYAML = async (file: File | string) => {
    upload.current?.abort()
    const controller = new AbortController()
    upload.current = controller
    setLoading(true)

    let source: string | undefined
    try {
      source = typeof file === 'string' ? file : await file.text()
      if (controller.signal.aborted) return

      await callback(source, controller.signal)
      if (controller.signal.aborted) return

      setCorrection(undefined)
      setAlert({ type: 'success', message: <T id="confirm.success.load" /> })
    } catch (error) {
      if (controller.signal.aborted) return

      if (source !== undefined && error instanceof Error) {
        setCorrection({ source, message: error.message })
      } else {
        setAlert({ type: 'error', message: <T id="common.fileLoadFailed" /> })
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <>
      <Button
        variant="outlined"
        size="sm"
        startDecorator={<FileUpIcon />}
        {...ButtonProps}
        type="button"
        loading={loading}
        onClick={() => fileInput.current?.click()}
      >
        {children || <T id="common.upload" />}
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept=".yaml,.yml"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void importYAML(file)
        }}
      />
      {correction && (
        <AppDialog
          open
          title={<T id="yamlImport.correct" />}
          onClose={() => {
            upload.current?.abort()
            setLoading(false)
            setCorrection(undefined)
          }}
          modalDialogProps={{ sx: { width: 720 } }}
        >
          <Stack spacing={2}>
            <Alert color="danger" role="alert" sx={{ overflowWrap: 'anywhere' }}>
              {correction.message}
            </Alert>
            <Box sx={{ height: 'min(48vh, 480px)' }}>
              <YAMLEditor ref={editor} data={correction.source} />
            </Box>
            <Button
              sx={{ alignSelf: 'end' }}
              loading={loading}
              onClick={() => importYAML(editor.current?.getValue() ?? correction.source)}
            >
              <T id="common.retry" />
            </Button>
          </Stack>
        </AppDialog>
      )}
    </>
  )
}

export default YAML
