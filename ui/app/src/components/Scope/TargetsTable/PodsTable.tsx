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
import type { TypesPod } from '@/openapi/index.schemas'
import { Checkbox } from '@mui/joy'
import { useIntl } from 'react-intl'

import DataTable from '@/components/DataTable'
import { T } from '@/components/T'

import { TargetsTableActions } from '.'

interface PodsTableProps extends TargetsTableActions {
  data: TypesPod[]
}

export default function PodsTable({ data, handleSelect, isSelected }: PodsTableProps) {
  const intl = useIntl()

  return (
    <DataTable
      label={intl.formatMessage({ id: 'newE.scope.targetPodsPreview' })}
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
          <th>
            <T id="common.ip" />
          </th>
          <th>
            <T id="common.state" />
          </th>
        </tr>
      </thead>
      <tbody>
        {data.map((pod) => {
          const key = `${pod.namespace}:${pod.name}`

          return (
            <tr key={key} onClick={handleSelect(key)} style={{ cursor: 'pointer' }}>
              <td>
                <Checkbox
                  checked={isSelected(key)}
                  readOnly
                  color="primary"
                  slotProps={{ input: { 'aria-label': `Select ${pod.name}` } }}
                />
              </td>
              <td>{pod.name}</td>
              <td>{pod.namespace}</td>
              <td>{pod.ip}</td>
              <td>{pod.state}</td>
            </tr>
          )
        })}
      </tbody>
    </DataTable>
  )
}
