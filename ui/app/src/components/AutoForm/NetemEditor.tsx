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
import { Box, Button, Checkbox, Chip, Divider, Stack, Typography } from '@mui/joy'
import { SlidersHorizontalIcon } from 'lucide-react'
import { useState } from 'react'
import { type FieldValues, useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import AppDialog from '@/components/AppDialog'
import { Form, SpecLabel, useZodForm } from '@/components/FormField'
import { T } from '@/components/T'

import { fieldLabel } from './fieldMessages'
import { GeneratedFields } from './fields'
import { type AtomFormData, formToRecords } from './formData'
import { netemGroups, netemSchema } from './netem'

export default function NetemEditor({ groups }: { groups: AtomFormData[] }) {
  const intl = useIntl()
  const {
    setValue,
    trigger,
    formState: { errors, submitCount },
  } = useFormContext()
  const watched = useWatch({ name: netemGroups })
  const values = Object.fromEntries(netemGroups.map((key, i) => [key, watched[i]]))
  const [open, setOpen] = useState(false)
  const selected = groups.filter(({ label }) => values[label])
  const error = submitCount > 0 && (errors.action?.message || netemGroups.some((key) => errors[key]))

  return (
    <Stack spacing={1}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Button
          type="button"
          size="sm"
          variant="outlined"
          startDecorator={<SlidersHorizontalIcon />}
          onClick={() => setOpen(true)}
        >
          <T id="fault.netem.configure" />
        </Button>
        {selected.map(({ label }) => {
          const value = values[label][label === 'delay' ? 'latency' : label]
          const unit = label === 'delay' || label === 'rate' ? '' : '%'
          return (
            <Chip key={label} size="sm">
              {fieldLabel(intl, label, 'NetworkChaos', true)} {value}
              {unit}
            </Chip>
          )
        })}
      </Stack>
      {error && (
        <Typography role="alert" level="body-sm" color="danger">
          {typeof error === 'string' ? error : <T id="validation.netemInvalid" />}
        </Typography>
      )}
      <AppDialog
        open={open}
        title={<T id="fault.netem.configure" />}
        onClose={() => setOpen(false)}
        modalDialogProps={{ sx: { width: 640 } }}
      >
        {open && (
          <NetemForm
            groups={groups}
            initial={values}
            onClose={() => setOpen(false)}
            onApply={(draft) => {
              for (const key of netemGroups) setValue(key, draft[key], { shouldDirty: true })
              if (submitCount) void trigger()
              setOpen(false)
            }}
          />
        )}
      </AppDialog>
    </Stack>
  )
}

function NetemForm({
  groups,
  initial,
  onClose,
  onApply,
}: {
  groups: AtomFormData[]
  initial: FieldValues
  onClose: () => void
  onApply: (values: FieldValues) => void
}) {
  const intl = useIntl()
  const form = useZodForm(initial, netemSchema(groups))
  const { submitCount, errors } = form.formState
  const enabledGroups = useWatch({
    control: form.control,
    name: netemGroups,
    compute: (values: unknown[]) => values.map(Boolean),
  })
  return (
    <Form methods={form} onSubmit={onApply} style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box sx={{ overflowY: 'auto', px: 0.5 }}>
        <Typography level="body-sm" sx={{ mb: 1.5 }}>
          <T id="fault.netem.hint" />
        </Typography>
        <Stack divider={<Divider />}>
          {groups.map(({ label, children }) => {
            const enabled = enabledGroups[netemGroups.indexOf(label)]
            return (
              <Stack key={label} spacing={1.5} sx={{ py: 1.5 }}>
                <Checkbox
                  checked={enabled}
                  label={<SpecLabel name={label}>{fieldLabel(intl, label, 'NetworkChaos', true)}</SpecLabel>}
                  onChange={(event) =>
                    form.setValue(
                      label,
                      event.target.checked ? (initial[label] ?? formToRecords(children!)) : undefined,
                    )
                  }
                />
                {enabled && (
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 1.5,
                      '& > *': { minWidth: 0, flex: '1 1 10rem' },
                      '& > fieldset': { flexBasis: '100%' },
                    }}
                  >
                    <GeneratedFields fields={children!} kind="NetworkChaos" parent={label} />
                  </Box>
                )}
              </Stack>
            )
          })}
        </Stack>
      </Box>
      <Box sx={{ pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
        {submitCount > 0 && !!Object.keys(errors).length && (
          <Typography role="alert" color="danger" level="body-sm" sx={{ mb: 1 }}>
            {typeof errors.action?.message === 'string' ? errors.action.message : <T id="validation.netemInvalid" />}
          </Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button type="button" variant="plain" color="neutral" onClick={onClose}>
            <T id="common.cancel" />
          </Button>
          <Button type="submit">
            <T id="fault.netem.apply" />
          </Button>
        </Stack>
      </Box>
    </Form>
  )
}
