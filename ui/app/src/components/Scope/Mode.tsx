/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { Option, Typography } from '@mui/joy'
import { useFormContext, useWatch } from 'react-hook-form'

import { SelectField, TextField } from '@/components/FormField'
import { T } from '@/components/T'

const valueLabels: Record<string, string> = {
  fixed: 'newExperiment.scope.count',
  'fixed-percent': 'newExperiment.scope.percent',
  'random-max-percent': 'newExperiment.scope.maxPercent',
}
const modes = ['all', 'one', ...Object.keys(valueLabels)]

interface ModeProps {
  modeScope: string
}

const Mode: ReactFCWithChildren<ModeProps> = ({ modeScope, children }) => {
  const { setValue, trigger, getFieldState } = useFormContext()
  const modePath = modeScope ? `${modeScope}.mode` : 'mode'
  const valuePath = modeScope ? `${modeScope}.value` : 'value'
  const mode = useWatch({ name: modePath })

  return (
    <>
      <SelectField
        name={modePath}
        label={<T id="newExperiment.scope.injectionMode" />}
        onChange={(_, next) => {
          if (!valueLabels[next]) setValue(valuePath, '', { shouldDirty: true, shouldValidate: true })
          else if (getFieldState(valuePath).isTouched || getFieldState(valuePath).invalid) void trigger(valuePath)
        }}
        afterSelect={children}
        helperText={!children && <T id="newExperiment.scope.injectionModeHelper" />}
      >
        {modes.map((option) => (
          <Option key={option} value={option}>
            {option}
          </Option>
        ))}
      </SelectField>

      {valueLabels[mode] && (
        <TextField
          name={valuePath}
          label={<T id={valueLabels[mode]} />}
          endDecorator={mode !== 'fixed' && <Typography level="body-sm">%</Typography>}
        />
      )}
    </>
  )
}

export default Mode
