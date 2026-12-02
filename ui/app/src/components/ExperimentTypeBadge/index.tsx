/*
 * Copyright 2026 Chaos Mesh Authors.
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
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import { Chip } from '@mui/joy'

import { T } from '@/components/T'

import { iconByKind, transByKind } from '@/lib/byKind'
import { experimentDefinition } from '@/lib/experimentCatalog'

export function ExperimentTypeIcon({ kind }: { kind?: string }) {
  return kind && (experimentDefinition(kind) || kind === 'Workflow' || kind === 'Schedule') ? (
    iconByKind(kind, 'inherit')
  ) : (
    <ScienceOutlinedIcon />
  )
}

export default function ExperimentTypeBadge({ kind }: { kind?: string }) {
  return (
    <Chip
      component="span"
      size="sm"
      color="neutral"
      startDecorator={<ExperimentTypeIcon kind={kind} />}
      sx={{ maxWidth: '100%', '& svg': { fontSize: 14 } }}
    >
      {kind ? transByKind(kind) : <T id="status.unknown" />}
    </Chip>
  )
}
