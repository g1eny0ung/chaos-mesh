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
import { FormControl, FormLabel, Option, Select, Stack } from '@mui/joy'
import { Form, Formik, type FormikValues } from 'formik'
import { useState } from 'react'

import { HostActionFields } from '@/components/AutoForm/HostActionFields'
import { hostActionInitialValues, hostActionSchema } from '@/components/AutoForm/hostActionForm'
import { Submit } from '@/components/FormField'
import { T } from '@/components/T'

const groups = Object.entries(physicalMachineActionGroups).map(([name, actions]) => ({ name, actions }))

export default function HostTarget({ action, onSubmit }: { action: string; onSubmit: (values: FormikValues) => void }) {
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
    <Stack spacing={1.5}>
      <FormControl>
        <FormLabel>
          <T id="newE.target.hostActionGroup" />
        </FormLabel>
        <Select
          size="sm"
          value={group?.name ?? null}
          onChange={(_, name) => {
            if (name) {
              setSelectedGroup(name)
              selectAction('')
            }
          }}
        >
          {groups.map(({ name }) => (
            <Option key={name} value={name}>
              {name}
            </Option>
          ))}
        </Select>
      </FormControl>
      {group && (
        <FormControl>
          <FormLabel>
            <T id="newE.target.hostAction" />
          </FormLabel>
          <Select
            size="sm"
            value={action || null}
            onChange={(_, next) => {
              if (next) selectAction(next)
            }}
          >
            {group.actions.map((item) => (
              <Option key={item} value={item}>
                {item}
              </Option>
            ))}
          </Select>
        </FormControl>
      )}
      {action && group?.actions.some((item) => item === action) && (
        <Formik
          key={action}
          enableReinitialize
          initialValues={hostActionInitialValues(action, spec)}
          validationSchema={hostActionSchema(action)}
          onSubmit={(values) => onSubmit(hostActionSchema(action).cast(values))}
        >
          <Form>
            <Stack spacing={1.5}>
              <HostActionFields action={action} />
              <Submit />
            </Stack>
          </Form>
        </Formik>
      )}
    </Stack>
  )
}
