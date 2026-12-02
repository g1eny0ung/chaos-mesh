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
import { physicalMachineActionGroups } from '@/formik/hostActions'
import { useExperimentActions, useExperimentStore } from '@/zustand/experiment'
import { Divider, Stack } from '@mui/joy'
import { Form, Formik, type FormikValues } from 'formik'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { HostActionFields } from '@/components/AutoForm/HostActionFields'
import { hostActionInitialValues, hostActionSchema } from '@/components/AutoForm/hostActionForm'
import { Submit } from '@/components/FormField'
import FormikEffect from '@/components/FormikEffect'
import HostActionGroupIcon from '@/components/HostActionGroupIcon'
import i18n from '@/components/T'

import SelectionCard, { SelectionGrid } from '../SelectionCard'

const groups = Object.entries(physicalMachineActionGroups).map(([name, actions]) => ({ name, actions }))

export default function HostTarget({
  action,
  onSubmit,
  onDraft,
}: {
  action: string
  onSubmit: (values: FormikValues) => void
  onDraft: (values: FormikValues) => void
}) {
  const intl = useIntl()
  const spec = useExperimentStore((state) => state.spec)
  const { setKindAction, setSpec } = useExperimentActions()
  const [selectedGroup, setSelectedGroup] = useState('')
  const group =
    groups.find((group) => group.actions.some((item) => item === action)) ??
    groups.find((group) => group.name === selectedGroup)

  const selectAction = (next: string) => {
    setKindAction(['PhysicalMachineChaos', next])
    setSpec({})
  }

  return (
    <>
      <SelectionGrid label={i18n('newE.target.hostActionGroup', intl)}>
        {groups.map(({ name }) => (
          <SelectionCard
            key={name}
            label={name}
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
        <SelectionGrid withDivider label={i18n('newE.target.hostAction', intl)}>
          {group.actions.map((item) => (
            <SelectionCard key={item} label={item} selected={action === item} onSelect={() => selectAction(item)} />
          ))}
        </SelectionGrid>
      )}
      {action && group?.actions.some((item) => item === action) && (
        <>
          <Divider sx={{ my: 4 }} />
          <Formik
            key={action}
            enableReinitialize
            initialValues={hostActionInitialValues(action, spec)}
            validationSchema={hostActionSchema(action)}
            onSubmit={(values) => onSubmit(hostActionSchema(action).cast(values))}
          >
            <Form>
              <FormikEffect didUpdate={onDraft} />
              <Stack spacing={1.5}>
                <HostActionFields action={action} />
                <Submit />
              </Stack>
            </Form>
          </Formik>
        </>
      )}
    </>
  )
}
