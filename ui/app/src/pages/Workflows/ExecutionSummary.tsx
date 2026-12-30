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
import type { CoreWorkflowStatus } from '@/openapi/index.schemas'
import { Alert, Button, Stack, Typography } from '@mui/joy'
import countBy from 'lodash/countBy'
import { LocateFixedIcon, TimerIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { TimestampTooltip } from '@/components/ListTimestamp'
import { StepStatus } from '@/components/NewWorkflowNext/FlowNode'
import type { StepState } from '@/components/NewWorkflowNext/utils/layout'
import { T } from '@/components/T'

import DateTime from '@/lib/luxon'

interface Props {
  status?: CoreWorkflowStatus
  startedAt?: string
  endedAt?: string
  states: StepState[]
  failure?: { name: string; reason?: string; onLocate: () => void }
}

const order: StepState[] = ['Succeed', 'Running', 'Failed', 'Aborted', 'Skipped', 'Pending']

export default function ExecutionSummary({ status, startedAt, endedAt, states, failure }: Props) {
  const [now, setNow] = useState(() => DateTime.now())
  const parsedStart = startedAt ? DateTime.fromISO(startedAt) : undefined
  const start = parsedStart && parsedStart.year > 1 ? parsedStart : undefined
  const running = status === 'running' && !endedAt && !!start

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setNow(DateTime.now()), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  const end = endedAt ? DateTime.fromISO(endedAt) : running ? now : undefined
  const elapsed = start && end && end >= start && end.diff(start).toFormat('hh:mm:ss')
  const counts = countBy(states)
  const failed = failure || status === 'failed'
  if (!elapsed && !states.length && !failed) return null

  return (
    <Stack sx={{ gap: 1, minWidth: 0, flexShrink: 0 }}>
      {(elapsed || states.length > 0) && (
        <Stack
          direction="row"
          sx={{
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 1.5,
            rowGap: 0.5,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {elapsed && startedAt && (
            <TimestampTooltip timestamp={startedAt} endTimestamp={endedAt}>
              <Typography level="body-sm" tabIndex={0} startDecorator={<TimerIcon size={16} />}>
                <T id="workflowExecution.elapsed" values={{ time: elapsed }} />
              </Typography>
            </TimestampTooltip>
          )}
          {states.length > 0 && (
            <Typography level="body-sm" fontWeight="md">
              <T id="workflowExecution.steps" values={{ count: states.length }} />
            </Typography>
          )}
          {order.map((state) =>
            counts[state] ? (
              <Typography
                key={state}
                level="body-sm"
                startDecorator={<StepStatus state={state} />}
                slotProps={{ startDecorator: { 'aria-hidden': true } }}
              >
                <T id={`workflowExecution.counts.${state}`} values={{ count: counts[state] }} />
              </Typography>
            ) : null,
          )}
        </Stack>
      )}
      {failed && (
        <Alert size="sm" color="danger" role="status" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {failure ? (
            <>
              <Typography level="body-sm" color="danger" sx={{ flex: '1 1 12rem', overflowWrap: 'anywhere' }}>
                <T
                  id={
                    failure.reason === 'StatusCheckNotExceedSuccessThreshold'
                      ? 'workflowExecution.thresholdMissed'
                      : 'workflowExecution.stepFailed'
                  }
                  values={{ name: failure.name }}
                />
              </Typography>
              <Button
                size="sm"
                variant="outlined"
                color="danger"
                startDecorator={<LocateFixedIcon />}
                onClick={failure.onLocate}
                sx={{ ml: 'auto', '@media (pointer: coarse)': { minHeight: 44 } }}
              >
                <T id="workflowExecution.locate" />
              </Button>
            </>
          ) : (
            <T id="workflowExecution.unknownCause" />
          )}
        </Alert>
      )}
    </Stack>
  )
}
