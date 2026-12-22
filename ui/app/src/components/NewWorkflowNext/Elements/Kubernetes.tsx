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
import { useIntl } from 'react-intl'

import { actionLabel } from '@/components/AutoForm/fieldMessages'
import { kubernetesActions, kubernetesKinds } from '@/components/AutoForm/kubernetesActionForm'
import { T } from '@/components/T'

import { iconByKind, transByKind } from '@/lib/byKind'

import { matchesAction } from '../data'
import DraggableBareNode from './DraggableBareNode'
import NodeGrid from './NodeGrid'
import type { SearchableElementsProps } from './types'

export default function Kubernetes({ onElementClick, query }: SearchableElementsProps) {
  const intl = useIntl()
  const { data: config } = useGetCommonConfig({ query: { enabled: false, staleTime: Stale.DAY } })
  const groups = kubernetesKinds(config?.dns_server_create === true, 'workflowField').flatMap((kind) => {
    const matchesKind = kind.toLowerCase().includes(query) || transByKind(kind, intl).toLowerCase().includes(query)
    const actions = kubernetesActions(kind).filter((key) => matchesKind || matchesAction(intl, key, query))
    return matchesKind || actions.length ? [{ kind, actions }] : []
  })

  if (!groups.length) {
    return (
      <Typography level="body-sm">
        <T id="newWorkflow.noMatches" />
      </Typography>
    )
  }

  return (
    <Stack spacing={1.5}>
      {groups.map(({ kind, actions }) => (
        <Stack key={kind} spacing={1}>
          <Typography component="h4" level="title-sm" fontWeight="lg" startDecorator={iconByKind(kind)}>
            {actions.length ? kind : transByKind(kind, intl)}
          </Typography>
          <NodeGrid>
            {actions.length > 0 ? (
              actions.map((action) => (
                <DraggableBareNode
                  key={action}
                  kind={kind}
                  act={action}
                  title={actionLabel(intl, action)}
                  startDecorator={null}
                  onNodeClick={onElementClick}
                >
                  {action}
                </DraggableBareNode>
              ))
            ) : (
              <DraggableBareNode kind={kind} startDecorator={null} onNodeClick={onElementClick}>
                {kind}
              </DraggableBareNode>
            )}
          </NodeGrid>
        </Stack>
      ))}
    </Stack>
  )
}
