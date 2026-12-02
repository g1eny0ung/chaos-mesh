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
import { physicalMachineActionGroups } from '@/formik/hostActions'
import { Stack, Typography } from '@mui/joy'

import HostActionGroupIcon from '@/components/HostActionGroupIcon'

import DraggableBareNode from './DraggableBareNode'
import NodeGrid from './NodeGrid'
import { ElementTypes, SearchableElementsProps } from './types'

const groups = Object.entries(physicalMachineActionGroups).map(([name, actions]) => ({
  name,
  actions: [...actions].sort(),
}))

export default function PhysicalNodes({ onElementClick, query }: SearchableElementsProps) {
  const matchingGroups = groups.flatMap(({ name, actions }) => {
    const matches = name.toLowerCase().includes(query)
      ? actions
      : actions.filter((action) => action.toLowerCase().includes(query))

    return matches.length ? [{ name, actions: matches }] : []
  })

  if (!matchingGroups.length) {
    return <Typography level="body-sm">No matching nodes.</Typography>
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
            sx={{ '& .MuiSvgIcon-root': { fontSize: '1rem' } }}
          >
            {name}
          </Typography>
          <NodeGrid>
            {actions.map((action) => (
              <DraggableBareNode
                key={action}
                elementType={ElementTypes.PhysicalNodes}
                kind="PhysicalMachineChaos"
                act={action}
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
