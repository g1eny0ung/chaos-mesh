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
import { useExperimentActions, useExperimentStore } from '@/zustand/experiment'
import { Box, Stack } from '@mui/joy'
import { useState } from 'react'
import type { FieldValues } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { HostActionFields } from '@/components/AutoForm/HostActionFields'
import { actionLabel } from '@/components/AutoForm/fieldMessages'
import { hostActionInitialValues, hostActionSchema } from '@/components/AutoForm/hostActionForm'
import { physicalMachineActionGroups } from '@/components/AutoForm/hostActions'
import { Form, FormDraft, Submit, useZodForm } from '@/components/FormField'
import HostActionGroupIcon from '@/components/HostActionGroupIcon'
import i18n from '@/components/T'

import SelectionCard, { SelectionGrid } from '../SelectionCard'

const groups = Object.entries(physicalMachineActionGroups).map(([name, actions]) => ({ name, actions }))

interface HostTargetProps {
  action: string
  onSubmit: (values: FieldValues) => void
  onDraft: (values: FieldValues) => void
}

function HostActionEditor({ action, onSubmit, onDraft }: HostTargetProps) {
  const spec = useExperimentStore((state) => state.spec)
  const methods = useZodForm(hostActionInitialValues(action, spec), hostActionSchema(action))
  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <FormDraft onChange={onDraft} />
      <Stack spacing={1.5}>
        <HostActionFields action={action} />
        <Submit />
      </Stack>
    </Form>
  )
}

export default function HostTarget({ action, onSubmit, onDraft }: HostTargetProps) {
  const intl = useIntl()
  const { setKindAction } = useExperimentActions()
  const [selectedGroup, setSelectedGroup] = useState('')
  const group =
    groups.find((group) => group.actions.some((item) => item === action)) ??
    groups.find((group) => group.name === selectedGroup)

  const selectAction = (next: string) => {
    setKindAction(['PhysicalMachineChaos', next])
  }

  return (
    <>
      <SelectionGrid label={i18n('newExperiment.target.hostActionGroup', intl)}>
        {groups.map(({ name }) => (
          <SelectionCard
            key={name}
            label={i18n('fault.group.' + name, intl)}
            icon={<HostActionGroupIcon name={name} />}
            selected={group?.name === name}
            onSelect={() => {
              setSelectedGroup(name)
              selectAction('')
            }}
          />
        ))}
      </SelectionGrid>
      {group && (
        <SelectionGrid withDivider name="action" label={i18n('newExperiment.target.hostAction', intl)}>
          {group.actions.map((item) => (
            <SelectionCard
              key={item}
              label={item}
              title={actionLabel(intl, item)}
              selected={action === item}
              onSelect={() => selectAction(item)}
            />
          ))}
        </SelectionGrid>
      )}
      {action && group?.actions.some((item) => item === action) && (
        <Box sx={{ mt: 2 }}>
          <HostActionEditor key={action} action={action} onSubmit={onSubmit} onDraft={onDraft} />
        </Box>
      )}
    </>
  )
}
