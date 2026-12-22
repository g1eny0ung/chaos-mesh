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
import { useIntl } from 'react-intl'

import { functionalNodes, nodeLabel } from '../data'
import DraggableBareNode from './DraggableBareNode'
import NodeGrid from './NodeGrid'
import type { ElementsProps } from './types'

export default function FunctionalNodes({ onElementClick }: ElementsProps) {
  const intl = useIntl()
  return (
    <NodeGrid>
      {functionalNodes.map((kind) => (
        <DraggableBareNode
          key={kind}
          kind={kind}
          title={intl.formatMessage({ id: nodeLabel(kind) })}
          onNodeClick={onElementClick}
        >
          {kind}
        </DraggableBareNode>
      ))}
    </NodeGrid>
  )
}
