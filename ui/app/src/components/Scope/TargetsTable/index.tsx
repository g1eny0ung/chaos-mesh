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
import type { TypesPhysicalMachine, TypesPod } from '@/openapi/index.schemas'
import { useComponentActions } from '@/zustand/component'
import type { Env } from '@/zustand/experiment'
import { Checkbox } from '@mui/joy'
import { useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import DataTable from '@/components/DataTable'
import { T } from '@/components/T'

interface TargetsTableProps {
  env: Env
  scope?: string
  data: (TypesPod & TypesPhysicalMachine)[]
}

const targetKey = ({ namespace, name }: TypesPod | TypesPhysicalMachine) => `${namespace}:${name}`

export default function TargetsTable({ env, scope = 'scope', data }: TargetsTableProps) {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const { setValue } = useFormContext()
  const isPod = env === 'k8s'
  const showNode = isPod && data.some((pod) => pod.nodeName != null)
  const targetPath = `${scope}.${isPod ? 'pods' : 'physicalMachines'}`
  const targets: string[] | undefined = useWatch({ name: targetPath })
  const selected = targets?.length ? new Set(targets) : undefined

  function handleSelect(key: string) {
    const next = new Set(selected ?? data.map(targetKey))
    if (!next.delete(key)) next.add(key)

    if (!next.size) {
      setAlert({
        type: 'warning',
        message: <T id="newExperiment.scope.required" />,
      })
      return
    }

    setValue(targetPath, [...next], { shouldDirty: true, shouldValidate: true })
  }

  return (
    <DataTable
      label={intl.formatMessage({
        id: isPod ? 'newExperiment.scope.targetPodsPreview' : 'newExperiment.scope.targetPhysicalMachinesPreview',
      })}
      hoverRow
      stickyHeader
      size="sm"
      scrollSx={{ maxHeight: 768, border: '1px solid', borderColor: 'divider', borderRadius: 'sm' }}
    >
      <thead>
        <tr>
          <th style={{ width: 40 }} />
          <th>
            <T id="common.name" />
          </th>
          <th>
            <T id="k8s.namespace" />
          </th>
          {isPod ? (
            <>
              {showNode && (
                <th>
                  <T id="newExperiment.impact.node" />
                </th>
              )}
              <th>
                <T id="common.ip" />
              </th>
              <th>
                <T id="common.state" />
              </th>
            </>
          ) : (
            <th>
              <T id="physic.address" />
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {data.map((target) => {
          const key = targetKey(target)

          return (
            <tr key={key} onClick={() => handleSelect(key)} style={{ cursor: 'pointer' }}>
              <td>
                <Checkbox
                  checked={selected?.has(key) ?? true}
                  readOnly
                  color="primary"
                  slotProps={{
                    input: {
                      'aria-label': intl.formatMessage(
                        { id: 'newExperiment.scope.selectTarget' },
                        { name: target.name },
                      ),
                    },
                  }}
                />
              </td>
              <td>{target.name}</td>
              <td>{target.namespace}</td>
              {isPod ? (
                <>
                  {showNode && (
                    <td>{target.nodeName === '' ? <T id="newExperiment.impact.unassigned" /> : target.nodeName}</td>
                  )}
                  <td>{target.ip}</td>
                  <td>{target.state}</td>
                </>
              ) : (
                <td>{target.address}</td>
              )}
            </tr>
          )
        })}
      </tbody>
    </DataTable>
  )
}
