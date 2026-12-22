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
import { translate } from '@/i18n/messages'
import { useResolvedTheme } from '@/zustand/system'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { yaml } from '@codemirror/lang-yaml'
import {
  HighlightStyle,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language'
import { lintGutter, lintKeymap, linter } from '@codemirror/lint'
import { searchKeymap } from '@codemirror/search'
import { Compartment, EditorState, Transaction } from '@codemirror/state'
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { Box, Sheet, Typography } from '@mui/joy'
import { YAMLException } from 'js-yaml'
import { type Ref, useEffect, useEffectEvent, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'

import { T } from '@/components/T'

import { loadYaml } from '@/lib/yaml'

export interface YAMLEditorHandle {
  getValue: () => string
}

interface YAMLEditorProps {
  data?: string
  readOnly?: boolean
  wrapLines?: boolean
  compact?: boolean
  ref?: Ref<YAMLEditorHandle>
}

type YAMLSyntaxError = { line: number; message: string }

const appearance = new Compartment()
const darkEditorTheme = EditorView.theme({}, { dark: true })
const compactTheme = [
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: [tags.propertyName, tags.separator], color: 'var(--joy-palette-primary-softColor)' },
      { tag: tags.comment, color: 'var(--joy-palette-text-tertiary)' },
    ]),
  ),
  EditorView.theme({
    '&': { fontSize: '0.75rem', backgroundColor: 'var(--joy-palette-background-surface)' },
    '.cm-scroller': { lineHeight: '1.55', scrollbarWidth: 'thin' },
    '.cm-content': { paddingBlock: '0.5rem' },
    '.cm-scroller .cm-gutters.cm-gutters-before': {
      color: 'var(--joy-palette-text-tertiary)',
      borderInlineEnd: 'none',
    },
    '.cm-gutters .cm-lineNumbers .cm-gutterElement': { fontSize: '0.6875rem', alignItems: 'start' },
    '.cm-line': { paddingRight: '0.625rem' },
    '.cm-panel.cm-search': { fontSize: '0.75rem' },
  }),
]

function editorAppearance(
  dark: boolean,
  readOnly: boolean,
  wrapLines: boolean,
  compact: boolean,
  errorDescription?: string,
) {
  return [
    dark ? darkEditorTheme : [],
    compact ? compactTheme : dark ? syntaxHighlighting(oneDarkHighlightStyle) : [],
    wrapLines ? EditorView.lineWrapping : [],
    EditorState.readOnly.of(readOnly),
    EditorView.editable.of(!readOnly),
    EditorView.contentAttributes.of({
      'aria-label': 'YAML',
      'aria-invalid': errorDescription ? 'true' : 'false',
      ...(errorDescription && { 'aria-describedby': errorDescription }),
      ...(readOnly && { tabindex: '0' }),
    }),
  ]
}

function yamlLint(reportError: (error: YAMLSyntaxError | null) => void) {
  return linter(({ state }) => {
    try {
      loadYaml(state.doc.toString())
      reportError(null)
      return []
    } catch (error) {
      if (!(error instanceof YAMLException)) throw error

      const from = Math.min(error.mark?.position ?? 0, state.doc.length)
      const message = error.reason
      reportError({ line: state.doc.lineAt(from).number, message })

      return [{ from, to: Math.min(from + 1, state.doc.length), severity: 'error', message }]
    }
  })
}

const editorPhrases = () =>
  EditorState.phrases.of({
    Find: translate('yamlEditor.find'),
    Replace: translate('yamlEditor.replace'),
    next: translate('yamlEditor.next'),
    previous: translate('yamlEditor.previous'),
    all: translate('yamlEditor.all'),
    'match case': translate('yamlEditor.case'),
    regexp: translate('yamlEditor.regexp'),
    'by word': translate('yamlEditor.word'),
    'replace all': translate('yamlEditor.replaceAll'),
    'current match': translate('yamlEditor.match'),
    'on line': translate('yamlEditor.line'),
    'replaced match on line $': translate('yamlEditor.replaced'),
    'replaced $ matches': translate('yamlEditor.replacedAll'),
    'Go to line': translate('yamlEditor.goTo'),
    go: translate('yamlEditor.go'),
    'Folded lines': translate('yamlEditor.folded'),
    'Unfolded lines': translate('yamlEditor.unfolded'),
    to: translate('yamlEditor.to'),
    'folded code': translate('yamlEditor.code'),
    unfold: translate('yamlEditor.unfoldCode'),
    Diagnostics: translate('yamlEditor.diagnostics'),
    'No diagnostics': translate('yamlEditor.noDiagnostics'),
    replace: translate('yamlEditor.replace'),
    close: translate('common.close'),
  })

const extensions = [
  yaml(),
  lintGutter(),
  lineNumbers(),
  history(),
  foldGutter({
    markerDOM(open) {
      const marker = document.createElement('span')
      marker.className = 'cm-yaml-fold-marker'
      marker.dataset.collapsed = String(!open)
      marker.title = translate(open ? 'common.fold' : 'common.unfold')
      return marker
    },
  }),
  indentOnInput(),
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, ...foldKeymap, ...lintKeymap]),
  EditorView.theme({
    '&': { height: '100%', isolation: 'isolate', borderRadius: 'inherit' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { overflow: 'auto', borderRadius: 'inherit', fontFamily: 'var(--joy-fontFamily-code)' },
    '.cm-gutters.cm-gutters-before': {
      backgroundColor: 'var(--joy-palette-background-surface)',
      color: 'var(--joy-palette-text-secondary)',
      border: 0,
      borderInlineEnd: '1px solid var(--joy-palette-divider)',
    },
    '.cm-content': { caretColor: 'var(--joy-palette-text-primary)' },
    '.cm-content ::selection': {
      backgroundColor: 'var(--joy-palette-primary-softBg)',
      color: 'var(--joy-palette-primary-softColor)',
    },
    '.cm-panels, .cm-tooltip': {
      backgroundColor: 'var(--joy-palette-background-surface)',
      color: 'var(--joy-palette-text-primary)',
      borderColor: 'var(--joy-palette-divider)',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      display: 'grid',
      alignItems: 'center',
      minWidth: 0,
      paddingInline: '2px',
      fontSize: '0.875em',
      fontVariantNumeric: 'tabular-nums',
    },
    '.cm-gutter-lint': { width: '12px' },
    '.cm-gutter-lint .cm-gutterElement': { display: 'grid', placeItems: 'center', padding: 0 },
    '.cm-gutter-lint .cm-lint-marker': { width: '10px', height: '10px' },
    '.cm-foldGutter .cm-yaml-fold-marker': {
      display: 'grid',
      placeItems: 'center',
      width: '16px',
      height: '100%',
      padding: 0,
      '&::before': {
        content: '""',
        width: '6px',
        height: '6px',
        boxSizing: 'border-box',
        borderBottom: '1.5px solid currentColor',
        borderRight: '1.5px solid currentColor',
        transform: 'translateY(-1px) rotate(45deg)',
      },
      '&[data-collapsed="true"]::before': { transform: 'translateX(-1px) rotate(-45deg)' },
    },
  }),
]

export default function YAMLEditor({
  data = '',
  readOnly = false,
  wrapLines = false,
  compact = false,
  ref,
}: YAMLEditorProps) {
  const [error, setSyntaxError] = useState<YAMLSyntaxError | null>(null)
  const syntaxError = readOnly ? null : error
  const lint = useMemo(() => (readOnly ? [] : yamlLint(setSyntaxError)), [readOnly])
  const errorId = useId()
  const errorDescription = syntaxError ? errorId : undefined
  const dark = useResolvedTheme() === 'dark'
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView>(null)

  const createEditor = useEffectEvent((parent: HTMLElement) => {
    return new EditorView({
      parent,
      doc: data,
      extensions: [
        ...extensions,
        editorPhrases(),
        appearance.of([editorAppearance(dark, readOnly, wrapLines, compact, errorDescription), lint]),
      ],
    })
  })

  useEffect(() => {
    const container = host.current
    if (!container) return

    const view = createEditor(container)
    editor.current = view

    const handleTab = (event: KeyboardEvent) => {
      if (event.key === 'Tab') delete container.dataset.pointerFocus
    }
    container.ownerDocument.addEventListener('keydown', handleTab, true)

    return () => {
      container.ownerDocument.removeEventListener('keydown', handleTab, true)
      editor.current = null
      view.destroy()
    }
  }, [])

  useEffect(() => {
    const view = editor.current
    if (!view) return

    const nextDoc = view.state.toText(data)
    if (!view.state.doc.eq(nextDoc)) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: nextDoc },
        annotations: Transaction.addToHistory.of(false),
      })
    }
  }, [data])

  useEffect(() => {
    editor.current?.dispatch({
      effects: appearance.reconfigure([editorAppearance(dark, readOnly, wrapLines, compact, errorDescription), lint]),
    })
  }, [dark, readOnly, wrapLines, compact, errorDescription, lint])

  const getValue = () => editor.current?.state.doc.toString() ?? data
  useImperativeHandle(ref, () => ({ getValue }))

  return (
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Sheet
        ref={host}
        variant="outlined"
        onPointerDownCapture={(event) => {
          event.currentTarget.dataset.pointerFocus = ''
        }}
        sx={(theme) => ({
          position: 'relative',
          boxSizing: 'border-box',
          flex: 1,
          minHeight: 0,
          borderRadius: 'sm',
          color: 'text.primary',
          '&:focus-within::after': {
            content: '""',
            position: 'absolute',
            inset: 'calc(-1 * var(--variant-borderWidth))',
            borderRadius: 'inherit',
            pointerEvents: 'none',
            zIndex: 1,
            ...theme.focus.default,
          },
          '&[data-pointer-focus]::after': { content: 'none' },
          '@supports selector(:has(:focus-visible))': {
            '&:not(:has(:focus-visible))::after': { content: 'none' },
          },
        })}
      />
      <Typography
        id={errorId}
        role="status"
        color="danger"
        level="body-sm"
        sx={{ mt: syntaxError ? 0.75 : 0, overflowWrap: 'anywhere' }}
      >
        {syntaxError && <T id="common.yamlSyntaxError" values={{ ...syntaxError }} />}
      </Typography>
    </Box>
  )
}
