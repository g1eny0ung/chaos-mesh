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
import { useNamespace, useSwitchNamespace } from '@/api/namespace'
import { useGetCommonConfig, useGetCommonQueryNamespaces } from '@/openapi'
import { getArchiveKind } from '@/pages/Archives/kind'
import { useComponentActions } from '@/zustand/component'
import { Box, Button, CircularProgress, Divider, IconButton, Modal, ModalDialog, Stack, Typography } from '@mui/joy'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FlaskConicalIcon,
  HashIcon,
  LayersIcon,
  SearchIcon,
  ShapesIcon,
  WorkflowIcon,
  XIcon,
} from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { useLocation, useMatch, useNavigate } from 'react-router'

import { sidebarRailMediaQuery } from '@/components/Layout/breakpoints'
import { T } from '@/components/T'

import SearchResults, { type SearchItem } from './SearchResults'
import { type SearchTerm, filterChoices, parseSearch } from './query'
import { useResourceSearch } from './resources'

interface SearchProps {
  open: boolean
  ready: boolean
  onClose: () => void
}

const createActions = [
  { to: '/experiments/new', title: 'newExperiment.create', icon: FlaskConicalIcon, aliases: 'experiment 实验' },
  { to: '/schedules/new', title: 'newSchedule.title', icon: ClockIcon, aliases: 'schedule 定时任务 计划' },
  { to: '/workflows/new', title: 'newWorkflow.title', icon: WorkflowIcon, aliases: 'workflow 工作流' },
]

const filters = [
  { prefix: 'ns:', label: 'k8s.namespace', icon: LayersIcon },
  { prefix: 'kind:', label: 'table.type', icon: ShapesIcon },
  { prefix: 'uid:', label: 'search.uid', icon: HashIcon },
]

const batchSize = 40

export default function GlobalSearch({ open, ready, onClose }: SearchProps) {
  const { pathname, search } = useLocation()
  const [recent, setRecent] = useState<string[]>([])

  // Keep only routes for this signed-in session. Resolve names from the current authorized lists.
  const match = /^\/(experiments|schedules|workflows|archives)\/([^/]+)\/?$/.exec(pathname)
  if (match && match[2] !== 'new') {
    const kind = getArchiveKind(new URLSearchParams(search).get('kind'))
    const route = `/${match[1]}/${match[2]}` + (match[1] === 'archives' ? `?kind=${kind}` : '')
    if (recent[0] !== route) setRecent([route, ...recent.filter((item) => item !== route)].slice(0, 5))
  }

  return open ? <SearchDialog ready={ready} recent={recent} onClose={onClose} /> : null
}

function SearchDialog({ ready, recent, onClose }: Omit<SearchProps, 'open'> & { recent: string[] }) {
  const intl = useIntl()
  const navigate = useNavigate()
  const creation = useMatch('/:resource/new')
  const { setConfirm } = useComponentActions()
  const switchNamespace = useSwitchNamespace()
  const namespace = useNamespace()
  const { data: config } = useGetCommonConfig({ query: { enabled: false } })
  const { data: scope } = useGetCommonQueryNamespaces({ query: { enabled: false } })
  const all = intl.formatMessage({ id: 'k8s.allNamespaces' })
  const current = namespace ?? all
  const [choosing, setChoosing] = useState(false)
  const [input, setInput] = useState('')
  const [caret, setCaret] = useState(0)
  const [active, setActive] = useState('')
  const [limit, setLimit] = useState(batchSize)
  const field = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const query = input.trim().toLowerCase()
  const terms = useMemo(() => parseSearch(input), [input])
  const exactNamespace = terms.find(({ field, value }) => field === 'ns' && scope?.namespaces.includes(value))?.value
  const { results, kinds, loading, failed, denied } = useResourceSearch(
    terms,
    recent,
    ready && !choosing,
    namespace,
    exactNamespace,
  )
  const token = !choosing ? terms.find((term) => term.field && caret >= term.start && caret <= term.end) : undefined
  const namespaces = !ready ? [] : namespace ? [namespace] : scope?.all ? scope.namespaces : []
  const suggestions =
    token?.field === 'ns'
      ? filterChoices(namespaces, token)
      : token?.field === 'kind'
        ? filterChoices(kinds, token)
        : []
  const enteringUid = token?.field === 'uid' && !token.value
  const title = intl.formatMessage({ id: choosing ? 'search.switch' : 'search.title' })
  const noAccess = !choosing && !ready && !!query && !scope?.all && !scope?.namespaces?.length

  function reset(value: string, selectNamespace = choosing, position = value.length) {
    setCaret(position)
    setChoosing(selectNamespace)
    setInput(value)
    setActive('')
    setLimit(batchSize)
  }

  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [input, choosing, token])

  // Programmatic completions don't scroll the caret into view like typing does.
  useLayoutEffect(() => {
    const node = field.current
    if (!node || caret < 0) return
    if (caret === input.length) {
      node.scrollLeft = node.scrollWidth
      return
    }
    if (node.selectionStart === caret) return
    node.setSelectionRange(caret, caret)
    if (node.scrollWidth <= node.clientWidth) return

    // A long namespace may put the insertion point offscreen in either direction.
    const context = document.createElement('canvas').getContext('2d')
    if (!context) return
    context.font = getComputedStyle(node).font
    const x = context.measureText(input.slice(0, caret)).width
    if (x < node.scrollLeft || x >= node.scrollLeft + node.clientWidth) {
      node.scrollLeft = x - node.clientWidth * 0.75
    }
  }, [input, caret])

  useEffect(() => {
    // Joy focuses the dialog when its portal mounts.
    const frame = requestAnimationFrame(() => field.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [choosing])

  function complete(term: SearchTerm, value: string) {
    const before = input.slice(0, term.start) + value
    const after = input.slice(term.end) || ' '
    reset(before + after, false, before.length + 1)
  }

  function go(to: string) {
    onClose()
    if (creation?.pathname === to) return
    const openPage = () => {
      document.querySelector('main')?.scrollTo(0, 0)
      return navigate(to)
    }
    if (creation) {
      setConfirm({
        title: intl.formatMessage({ id: 'search.leave' }),
        description: <T id="search.leaveHint" />,
        handle: openPage,
      })
    } else {
      openPage()
    }
  }

  function paginate(group: SearchItem[], count: number, nextId: string) {
    group.push({
      id: 'more:' + nextId,
      title: intl.formatMessage({ id: 'search.more' }, { count: count - limit }),
      icon: ChevronRightIcon,
      run: () => {
        setActive(nextId)
        setLimit(limit + batchSize)
      },
    })
  }

  const primary: SearchItem[] = []
  const items: SearchItem[] = []
  if (choosing) {
    const options = scope?.all ? ['All', ...scope.namespaces] : (scope?.namespaces ?? [])
    const matches = options.filter((ns) => (ns === 'All' ? 'All ' + all : ns).toLowerCase().includes(query))
    for (const ns of matches.slice(0, limit)) {
      items.push({
        id: `ns:${ns}`,
        title: ns === 'All' ? all : ns,
        icon: LayersIcon,
        current: (namespace ?? 'All') === ns,
        run: () => {
          onClose()
          switchNamespace(ns)
        },
      })
    }
    if (matches.length > limit) paginate(items, matches.length, 'ns:' + matches[limit])
  } else {
    if (token && suggestions.length) {
      for (const value of suggestions.slice(0, limit)) {
        primary.push({
          id: 'filter:' + value,
          title: value,
          icon: token.field === 'ns' ? LayersIcon : ShapesIcon,
          run: () => complete(token, value),
        })
      }
      if (suggestions.length > limit) paginate(primary, suggestions.length, 'filter:' + suggestions[limit])
    } else {
      const words = query
        .replace(/新建|创建/g, 'create ')
        .trim()
        .split(/\s+/)
      const matches = (text: string) => words.every((term) => text.toLowerCase().includes(term))
      for (const { to, title, aliases, icon } of createActions) {
        const label = intl.formatMessage({ id: title })
        if (matches(`${label} new create ${aliases}`)) primary.push({ id: to, title: label, icon, run: () => go(to) })
      }
      const label = intl.formatMessage({ id: 'search.switch' })
      if (ready && config?.cluster_mode !== false && scope && matches(`${label} switch namespace ns 切换命名空间`)) {
        primary.push({ id: 'namespace', title: label, icon: LayersIcon, next: true, run: () => reset('', true) })
      }
    }
    for (const result of results.slice(0, limit)) {
      items.push({ id: result.to, title: result.name, result, run: () => go(result.to) })
    }
    if (results.length > limit) paginate(items, results.length, results[limit].to)
  }

  const options = [...primary, ...items]
  const index = Math.max(
    0,
    options.findIndex((option) => option.id === active),
  )

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.stopPropagation()
      return
    }
    if (event.key === 'Escape' && choosing) {
      event.stopPropagation()
      reset('', false)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      options[index]?.run()
    } else if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
      setActive(options[next].id)
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <Modal open onClose={onClose}>
      <ModalDialog
        aria-label={title}
        sx={{
          width: 640,
          maxWidth: 'calc(100vw - 24px)',
          p: 0,
          gap: 0,
          borderRadius: 'lg',
          '--search-top': { xs: 'max(12px, env(safe-area-inset-top))', sm: 'min(12dvh, 112px)' },
          top: 'var(--search-top)',
          transform: 'translateX(-50%)',
          maxHeight: 'min(38rem, calc(100dvh - var(--search-top) - 24px))',
          overflow: 'hidden',
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          sx={{
            alignItems: 'center',
            px: 1.5,
            py: 0.5,
            '& .MuiIconButton-root': { '--IconButton-size': '44px' },
            [sidebarRailMediaQuery]: { py: 1.25, '& .MuiIconButton-root': { '--IconButton-size': '32px' } },
          }}
        >
          {choosing ? (
            <IconButton aria-label={intl.formatMessage({ id: 'search.back' })} onClick={() => reset('', false)}>
              <ArrowLeftIcon />
            </IconButton>
          ) : (
            <SearchIcon aria-hidden size={20} />
          )}
          <Box
            component="input"
            ref={field}
            autoComplete="off"
            enterKeyHint="go"
            spellCheck={false}
            role="combobox"
            aria-label={title}
            aria-expanded
            aria-autocomplete="list"
            aria-controls={id}
            aria-activedescendant={options.length ? `${id}-${index}` : undefined}
            value={input}
            onChange={({ target }) => reset(target.value, choosing, target.selectionStart ?? target.value.length)}
            onSelect={({ currentTarget }) => {
              const { selectionStart, selectionEnd } = currentTarget
              const position = selectionStart === selectionEnd ? (selectionStart ?? -1) : -1
              if (position !== caret) {
                setCaret(position)
                setActive('')
              }
            }}
            onKeyDown={handleKey}
            placeholder={intl.formatMessage({ id: choosing ? 'search.findNamespace' : 'search.placeholder' })}
            sx={{
              flex: 1,
              minWidth: 0,
              border: 0,
              outline: 0,
              p: 0,
              bgcolor: 'transparent',
              color: 'text.primary',
              font: 'inherit',
              fontSize: 16,
              '&::placeholder': { color: 'text.tertiary' },
            }}
          />
          {loading && <CircularProgress size="sm" aria-label={intl.formatMessage({ id: 'common.loading' })} />}
          <IconButton size="sm" aria-label={intl.formatMessage({ id: 'common.close' })} onClick={onClose}>
            <XIcon />
          </IconButton>
        </Stack>
        {!choosing && (!query || (/\s$/.test(input) && !token)) && (
          <Stack
            direction="row"
            role="group"
            aria-label={intl.formatMessage({ id: 'search.hint' })}
            sx={{ gap: 0.75, flexWrap: 'wrap', px: 1.5, pb: 1.25 }}
          >
            {filters.map(({ prefix, label, icon: Icon }) => (
              <Button
                key={prefix}
                size="sm"
                variant="outlined"
                color="neutral"
                startDecorator={<Icon size={14} />}
                sx={{ px: 1, minHeight: 44, [sidebarRailMediaQuery]: { minHeight: 28 } }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  reset(input + prefix)
                  field.current?.focus()
                }}
              >
                <T id={label} />
              </Button>
            ))}
          </Stack>
        )}
        <Divider />
        <Box
          ref={list}
          role="listbox"
          aria-label={title}
          id={id}
          aria-busy={loading}
          sx={{ minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', p: 1, scrollPadding: '8px' }}
        >
          <SearchResults
            items={primary}
            label={
              <T
                id={suggestions.length ? (token?.field === 'ns' ? 'k8s.namespace' : 'table.type') : 'search.actions'}
              />
            }
            id={id}
            index={index}
            onActivate={setActive}
          />
          <SearchResults
            items={items}
            label={
              choosing ? (
                title
              ) : query ? (
                <T id="search.results" values={{ count: results.length }} />
              ) : (
                <T id="search.recent" />
              )
            }
            id={id}
            offset={primary.length}
            index={index}
            onActivate={setActive}
          />
          {!options.length && !failed && !denied && !noAccess && (
            <Typography role="status" level="body-sm" sx={{ py: 4, textAlign: 'center' }}>
              <T id={loading ? 'common.loading' : enteringUid ? 'search.enterUid' : 'search.none'} />
            </Typography>
          )}
          {(failed || denied || (noAccess && !primary.length)) && (
            <Typography role="status" level="body-sm" color="warning" sx={{ px: 1.5, py: 1 }}>
              <T id={noAccess ? 'common.noNamespaces' : failed ? 'common.searchFailed' : 'search.denied'} />
            </Typography>
          )}
        </Box>
        <Divider />
        <Stack
          direction="row"
          spacing={1.25}
          sx={{
            display: { xs: choosing ? 'none' : 'flex', sm: 'flex' },
            px: 2,
            py: 1.25,
            alignItems: 'center',
            justifyContent: 'space-between',
            bgcolor: 'background.level1',
          }}
        >
          {!choosing && ready && (
            <Typography
              level="body-xs"
              noWrap
              startDecorator={<LayersIcon size={14} />}
              title={intl.formatMessage({ id: 'search.scope' }, { namespace: current })}
              sx={{ minWidth: 0 }}
            >
              {current}
            </Typography>
          )}
          {!choosing && (
            <Typography level="body-xs" sx={{ flexShrink: 0 }}>
              <T id="search.hint" /> <Box component="code">ns: kind: uid:</Box>
            </Typography>
          )}
          <Stack direction="row" spacing={1.5} sx={{ display: { xs: 'none', sm: 'flex' }, flexShrink: 0, ml: 'auto' }}>
            <Typography level="body-xs">
              ↑↓ <T id="search.navigate" />
            </Typography>
            <Typography level="body-xs">
              ↵ <T id="search.select" />
            </Typography>
            <Typography level="body-xs">
              Esc <T id={choosing ? 'search.back' : 'common.close'} />
            </Typography>
          </Stack>
        </Stack>
      </ModalDialog>
    </Modal>
  )
}
