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
import { Box, IconButton, Sheet, Typography } from '@mui/joy'
import { CopyIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { copyText } from '@/lib/copyText'

interface CopyableCodeBlockProps {
  title: string
  text?: string
  placeholderText?: string
  preview?: boolean
  children?: React.ReactNode
}

const CopyableCodeBlock = ({ title, text, placeholderText, preview = false, children }: CopyableCodeBlockProps) => {
  const intl = useIntl()
  const code = text || placeholderText

  return (
    <Sheet
      variant="outlined"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gridTemplateAreas: preview ? '"title copy" "code code"' : '"title title" "code copy"',
        alignItems: 'center',
        borderRadius: 'sm',
        overflow: 'hidden',
        bgcolor: 'background.level1',
      }}
    >
      <Typography
        level={preview ? 'title-sm' : 'body-xs'}
        sx={{
          gridArea: 'title',
          px: 1.5,
          pt: preview ? 0 : 1,
          ...(preview && {
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            fontFamily: 'var(--joy-fontFamily-code)',
          }),
        }}
      >
        {title}
        {preview && (
          <Typography
            level="body-xs"
            noWrap
            sx={{ opacity: placeholderText ? 1 : 0, transition: placeholderText ? 'opacity 0s 150ms' : undefined }}
          >
            {placeholderText && children}
          </Typography>
        )}
      </Typography>
      <IconButton
        type="button"
        variant="plain"
        color="neutral"
        size="sm"
        aria-label={intl.formatMessage({ id: 'auth.addToken.copyItem' }, { item: title })}
        title={intl.formatMessage({ id: 'common.copy' })}
        disabled={!text}
        onClick={() => text && copyText(text)}
        sx={{ gridArea: 'copy', m: 0.5 }}
      >
        <CopyIcon size={16} />
      </IconButton>
      <Box
        component={code ? 'pre' : 'div'}
        inert={!!placeholderText}
        sx={{
          gridArea: 'code',
          minWidth: 0,
          m: 0,
          px: 1.5,
          // Let the copy button size the command row, leaving room for a horizontal scrollbar.
          py: preview ? 1 : 0,
          overflow: 'auto',
          fontFamily: 'var(--joy-fontFamily-code)',
          fontSize: 'var(--joy-fontSize-xs)',
          lineHeight: 1.6,
          color: 'text.primary',
          ...(preview && {
            height: 'clamp(10rem, 30dvh, 19rem)',
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.surface',
          }),
        }}
      >
        {code || children}
      </Box>
    </Sheet>
  )
}

export default CopyableCodeBlock
