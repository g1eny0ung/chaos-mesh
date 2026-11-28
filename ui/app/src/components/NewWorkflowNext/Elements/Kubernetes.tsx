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
import { Stale } from '@/api/queryUtils'
import { useGetCommonConfig } from '@/openapi'
import { Stack, Typography } from '@mui/joy'

import { kubernetesActions, kubernetesKinds } from '@/components/AutoForm/kubernetesActionForm'

import { iconByKind } from '@/lib/byKind'

import DraggableBareNode from './DraggableBareNode'
import NodeGrid from './NodeGrid'
import { ElementTypes, SearchableElementsProps } from './types'

export default function Kubernetes({ onElementClick, query }: SearchableElementsProps) {
  const { data: config } = useGetCommonConfig({ query: { enabled: false, staleTime: Stale.DAY } })
  const groups = kubernetesKinds(config?.dns_server_create === true, 'workflowField').flatMap((kind) => {
    const matchesKind = kind.toLowerCase().includes(query)
    const actions = kubernetesActions(kind).filter(
      ({ key, name }) => matchesKind || key.toLowerCase().includes(query) || name.toLowerCase().includes(query),
    )
    return matchesKind || actions.length ? [{ kind, actions }] : []
  })

  if (!groups.length) {
    return <Typography level="body-sm">No matching nodes.</Typography>
  }

  return (
    <Stack spacing={1.5}>
      {groups.map(({ kind, actions }) => (
        <Stack key={kind} spacing={1}>
          <Typography
            component="h4"
            level="title-sm"
            fontWeight="lg"
            startDecorator={iconByKind(kind, 'inherit')}
            sx={{ '& .MuiSvgIcon-root': { fontSize: '1rem' } }}
          >
            {kind}
          </Typography>
          <NodeGrid>
            {actions.length > 0 ? (
              actions.map(({ key: action }) => (
                <DraggableBareNode
                  key={action}
                  elementType={ElementTypes.Kubernetes}
                  kind={kind}
                  act={action}
                  startDecorator={null}
                  onNodeClick={onElementClick}
                >
                  {action}
                </DraggableBareNode>
              ))
            ) : (
              <DraggableBareNode
                elementType={ElementTypes.Kubernetes}
                kind={kind}
                startDecorator={null}
                onNodeClick={onElementClick}
              >
                {kind}
              </DraggableBareNode>
            )}
          </NodeGrid>
        </Stack>
      ))}
    </Stack>
  )
}
