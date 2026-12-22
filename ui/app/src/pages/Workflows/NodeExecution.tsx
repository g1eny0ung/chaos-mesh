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
 */
import type { CoreEvent, CoreNode } from '@/openapi/index.schemas'
import { Alert, Divider, Stack, Typography } from '@mui/joy'
import { CircleAlertIcon, InfoIcon, ListIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Rows } from '@/components/ObjectConfiguration/ResourceOverview'
import DetailEvents from '@/components/ResourceDetailContent/DetailEvents'
import SectionHeader from '@/components/ResourceDetailContent/SectionHeader'
import { T } from '@/components/T'

import { format } from '@/lib/luxon'

interface NodeExecutionProps {
  node: CoreNode
  events?: CoreEvent[]
}

export default function NodeExecution({ node, events }: NodeExecutionProps) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const reasonId = `workflowNodeResult.reasons.${node.reason}`
  const reason = node.reason && (intl.messages[reasonId] ? t(reasonId) : node.reason)
  const tone = node.state === 'Failed' ? 'danger' : node.state === 'Aborted' ? 'warning' : 'neutral'
  const nodeEvents = node.uid ? events?.filter((event) => event.object_id === node.uid) : undefined
  const branches = node.conditional_branches?.flatMap<[string, string, 'primary' | 'secondary']>(
    ({ evaluation_result, template, name }, index) => {
      if (!evaluation_result) return []
      const result =
        evaluation_result === 'True' ? 'selected' : evaluation_result === 'False' ? 'notSelected' : 'undetermined'
      return [
        [
          `${index + 1} · ${template || name || '—'}`,
          t(`workflowNodeResult.${result}`),
          result === 'selected' ? 'primary' : 'secondary',
        ],
      ]
    },
  )

  return (
    <>
      <Stack sx={{ gap: 2.5, mb: 1.5, '& dl': { rowGap: 1.5 } }}>
        {reason && (
          <Alert
            color={tone}
            startDecorator={tone === 'neutral' ? <InfoIcon size={17} /> : <CircleAlertIcon size={17} />}
            sx={{
              overflowWrap: 'anywhere',
              lineHeight: 1.6,
              borderRadius: 'md',
              bgcolor: `color-mix(in srgb, var(--joy-palette-${tone}-softBg) 45%, var(--joy-palette-background-surface))`,
              border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
            }}
          >
            {reason}
          </Alert>
        )}
        <Stack
          sx={{
            container: 'overview / inline-size',
            gap: 1,
            '& dd': { '@container overview (min-width: 26rem)': { mt: 0.5 } },
          }}
        >
          <Rows
            rows={[
              [t('workflowNodeResult.instance'), node.name],
              [t('workflowNodeResult.started'), node.started_at && format(node.started_at, intl.locale)],
              [t('workflowNodeResult.deadline'), node.deadline && format(node.deadline, intl.locale)],
              [t('workflowNodeResult.exitCode'), node.exit_code?.toString(), 'primary'],
            ]}
          />
          {!!node.exit_code && (
            <Typography level="body-sm">
              <T id="workflowNodeResult.nonzeroExit" />
            </Typography>
          )}
        </Stack>
        {!!branches?.length && <Rows title={t('workflowNodeResult.branches')} rows={branches} />}
        <Divider />
        <SectionHeader icon={<ListIcon />} title={<T id="workflowNodeResult.events" />} count={nodeEvents?.length} />
      </Stack>
      {nodeEvents?.length ? (
        <DetailEvents key={node.uid} events={nodeEvents} showNodeName={false} />
      ) : (
        <Typography level="body-sm">
          <T id={nodeEvents ? 'workflowNodeResult.noEvents' : 'workflowNodeResult.eventsUnavailable'} />
        </Typography>
      )}
    </>
  )
}
