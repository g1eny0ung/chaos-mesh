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
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import { Box, IconButton, Sheet, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

interface CopyableCodeBlockProps {
  title: string
  text?: string
  onCopy: (text: string) => void
  preview?: boolean
  children?: React.ReactNode
}

const CopyableCodeBlock = ({ title, text, onCopy, preview = false, children }: CopyableCodeBlockProps) => {
  const intl = useIntl()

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
          ...(preview && { fontFamily: 'var(--joy-fontFamily-code)' }),
        }}
      >
        {title}
      </Typography>
      <IconButton
        type="button"
        variant="plain"
        color="neutral"
        size="sm"
        aria-label={intl.formatMessage({ id: 'settings.addToken.copyItem' }, { item: title })}
        title={intl.formatMessage({ id: 'common.copy' })}
        disabled={!text}
        onClick={() => text && onCopy(text)}
        sx={{ gridArea: 'copy', m: 0.5 }}
      >
        <ContentCopyOutlinedIcon sx={{ fontSize: 16 }} />
      </IconButton>
      <Box
        component={text ? 'pre' : 'div'}
        sx={{
          gridArea: 'code',
          minWidth: 0,
          m: 0,
          px: 1.5,
          py: 1,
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
        {text ?? children}
      </Box>
    </Sheet>
  )
}

export default CopyableCodeBlock
