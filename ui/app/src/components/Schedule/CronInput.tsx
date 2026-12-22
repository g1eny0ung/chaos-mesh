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
import {
  Box,
  Dropdown,
  FormControl,
  FormHelperText,
  FormLabel,
  Menu,
  MenuButton,
  MenuItem,
  Stack,
  Textarea,
  Typography,
} from '@mui/joy'
import { ChevronDownIcon, RepeatIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useController } from 'react-hook-form'

import { SpecLabel } from '@/components/FormField'
import { T } from '@/components/T'

import { describeSchedule, fieldRange, parseSchedule } from '@/lib/cron'

const presets = [
  ['hourly', '0 * * * *'],
  ['fiveMinutes', '*/5 * * * *'],
  ['morning', '0 9 * * *'],
  ['workdays', '0 9 * * MON-FRI'],
  ['halfMinute', '*/30 * * * * *'],
  ['fiveSeconds', '@every 5s'],
  ['midnight', '@daily'],
  ['shanghai', 'CRON_TZ=Asia/Shanghai 0 9 * * *'],
]

export default function CronInput({ name }: { name: string }) {
  const { field, fieldState } = useController({ name })
  const control = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const schedule = parseSchedule(field.value)
  const { fields, error } = schedule
  const active =
    cursor === null ? undefined : (fields?.find((part) => cursor <= part.start + part.value.length) ?? fields?.at(-1))
  const editing = cursor !== null
  const showError =
    !!error && (fieldState.isTouched || fieldState.invalid || !!fields || (!!field.value?.trim() && !editing))

  // Collapsing on blur would move the next button between pointerdown and click.
  useEffect(() => {
    if (!editing) return
    function closeOutside(event: Event) {
      if (!control.current?.contains(event.target as Node)) setCursor(null)
    }
    document.addEventListener('click', closeOutside, true)
    document.addEventListener('keyup', closeOutside, true)
    return () => {
      document.removeEventListener('click', closeOutside, true)
      document.removeEventListener('keyup', closeOutside, true)
    }
  }, [editing])

  function selectPart(start: number, length: number) {
    input.current?.focus()
    input.current?.setSelectionRange(start, start + length)
    setCursor(start)
  }

  function applyPreset(value: string) {
    field.onChange(value)
    const first = parseSchedule(value).fields?.[0]
    // Return focus after the menu has restored its trigger and the textarea has updated.
    requestAnimationFrame(() => {
      if (first) selectPart(first.start, first.value.length)
      else if (value.startsWith('@every ')) selectPart(7, value.length - 7)
      else selectPart(0, value.length)
    })
  }

  return (
    <FormControl ref={control} error={showError}>
      <FormLabel>
        <SpecLabel name={name}>
          <T id="cron.label" />
        </SpecLabel>
      </FormLabel>
      <Textarea
        size="sm"
        name={name}
        value={field.value ?? ''}
        placeholder="0 * * * *"
        onChange={({ target }) => {
          setCursor(target.selectionStart)
          field.onChange(target.value.replace(/[\r\n]/g, ' '))
        }}
        onBlur={field.onBlur}
        slotProps={{
          textarea: {
            ref: (element) => {
              input.current = element
              field.ref(element)
            },
            spellCheck: false,
            autoCapitalize: 'off',
            autoComplete: 'off',
            'aria-invalid': showError || undefined,
            onFocus: (e) => setCursor(e.currentTarget.selectionStart),
            onSelect: (e) => setCursor(e.currentTarget.selectionStart),
            onKeyDown: (e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                setCursor(null)
                e.currentTarget.blur()
              }
            },
          },
        }}
        sx={{
          flexDirection: 'row',
          alignItems: 'center',
          '& textarea': { fontFamily: 'code', alignSelf: 'center' },
          '& .MuiTextarea-endDecorator': { m: 0, flexShrink: 0, borderLeft: '1px solid', borderColor: 'divider' },
        }}
        endDecorator={
          <Dropdown>
            <MenuButton type="button" size="sm" color="primary" variant="plain" endDecorator={<ChevronDownIcon />}>
              <T id="cron.presets" />
            </MenuButton>
            <Menu
              disablePortal
              size="sm"
              placement="bottom-end"
              sx={{ maxWidth: 'calc(100vw - 2rem)', maxHeight: '50dvh', overflowY: 'auto' }}
            >
              {presets.map(([label, value]) => (
                <MenuItem
                  key={value}
                  selected={field.value === value}
                  onClick={() => applyPreset(value)}
                  sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
                >
                  <T id={'cron.' + label} />
                  <Typography level="body-xs" fontFamily="code" sx={{ overflowWrap: 'anywhere' }}>
                    {value}
                  </Typography>
                </MenuItem>
              ))}
            </Menu>
          </Dropdown>
        }
      />
      <FormHelperText component="div" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
        {active && (
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
            {fields?.map((part) => (
              <Box
                component="button"
                type="button"
                key={part.unit.key}
                aria-current={part === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectPart(part.start, part.value.length)}
                sx={{
                  border: 0,
                  bgcolor: 'transparent',
                  color: 'text.tertiary',
                  cursor: 'pointer',
                  px: 0.75,
                  py: 0.25,
                  font: 'inherit',
                  borderRadius: 'xs',
                  overflowWrap: 'anywhere',
                  '&:hover': { color: 'text.primary' },
                  '&[aria-current="true"]': { color: 'primary.softColor', bgcolor: 'primary.softBg', fontWeight: 'md' },
                }}
              >
                <T id={'cron.' + part.unit.key} /> <code>{part.value}</code>
              </Box>
            ))}
          </Stack>
        )}
        {error ? (
          showError ? (
            <span role="alert">{error}</span>
          ) : (
            <T id="cron.hint" />
          )
        ) : (
          <>
            {active && (
              <Typography level="body-xs" sx={{ mb: 0.5 }}>
                <T
                  id="cron.range"
                  values={{ field: <T id={'cron.' + active.unit.key} />, range: fieldRange(active.unit) }}
                />
              </Typography>
            )}
            {editing && schedule.interval && (
              <Typography level="body-xs" sx={{ mb: 0.5 }}>
                <T id="cron.intervalHint" />
              </Typography>
            )}
            <Typography level="body-sm" aria-live="polite" startDecorator={<RepeatIcon />}>
              {describeSchedule(schedule)}
            </Typography>
          </>
        )}
      </FormHelperText>
    </FormControl>
  )
}
