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
import { Stack, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

import { actionLabel } from '@/components/AutoForm/fieldMessages'
import { physicalMachineActionGroups } from '@/components/AutoForm/hostActions'
import HostActionGroupIcon from '@/components/HostActionGroupIcon'
import { T } from '@/components/T'

import { matchesAction } from '../data'
import DraggableBareNode from './DraggableBareNode'
import NodeGrid from './NodeGrid'
import type { SearchableElementsProps } from './types'

const groups = Object.entries(physicalMachineActionGroups).map(([name, actions]) => ({
  name,
  actions: [...actions].sort(),
}))

export default function PhysicalNodes({ onElementClick, query }: SearchableElementsProps) {
  const intl = useIntl()
  const matchingGroups = groups.flatMap(({ name, actions }) => {
    const groupLabel = intl.formatMessage({ id: 'fault.group.' + name })
    const matches =
      name.toLowerCase().includes(query) || groupLabel.toLowerCase().includes(query)
        ? actions
        : actions.filter((action) => matchesAction(intl, action, query))

    return matches.length ? [{ name, actions: matches }] : []
  })

  if (!matchingGroups.length) {
    return (
      <Typography level="body-sm">
        <T id="newWorkflow.noMatches" />
      </Typography>
    )
  }

  return (
    <Stack spacing={1.5}>
      {matchingGroups.map(({ name, actions }) => (
        <Stack key={name} spacing={1}>
          <Typography
            component="h4"
            level="title-sm"
            fontWeight="lg"
            startDecorator={<HostActionGroupIcon name={name} />}
          >
            <T id={'fault.group.' + name} />
          </Typography>
          <NodeGrid>
            {actions.map((action) => (
              <DraggableBareNode
                key={action}
                kind="PhysicalMachineChaos"
                act={action}
                title={actionLabel(intl, action)}
                startDecorator={null}
                onNodeClick={onElementClick}
              >
                {action}
              </DraggableBareNode>
            ))}
          </NodeGrid>
        </Stack>
      ))}
    </Stack>
  )
}
