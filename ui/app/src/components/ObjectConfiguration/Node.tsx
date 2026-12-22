/*
 * Copyright 2021 Chaos Mesh Authors.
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
import type { V1alpha1Template } from '@/openapi/index.schemas'
import { Box, Stack } from '@mui/joy'
import { useIntl } from 'react-intl'

import { workflowExperiment } from '@/lib/experimentCatalog'

import { FaultOverview, Rows } from './ResourceOverview'
import { displayValue, secondsLabel } from './displayValue'

interface NodeConfigurationProps {
  template: V1alpha1Template
}

function checkEndpoint(value?: string) {
  if (!value) return

  // Credentials and query parameters do not belong in the overview.
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin + url.pathname
  } catch {
    return undefined
  }
}

export function StatusCheckDetails({
  check,
  abortOnFailure,
}: {
  check?: V1alpha1Template['statusCheck']
  abortOnFailure?: boolean
}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  if (!check) return null

  const { http, mode = 'Synchronous' } = check
  return (
    <>
      {http && (
        <Rows
          title={check.type ?? 'HTTP'}
          rows={[
            [t('fault.field.method'), http.method ?? 'GET'],
            [t('fault.field.url'), checkEndpoint(http.url)],
            [t('newWorkflow.node.statusCode'), http.criteria?.statusCode],
            [t('workflow.celExpression'), http.criteria?.expression],
          ]}
        />
      )}
      <Rows
        title={t('newExperiment.sections.runSettings')}
        rows={[
          [t('workflow.checkMode'), mode],
          [t('common.duration'), check.duration],
          [secondsLabel(intl, 'workflow.checkInterval'), displayValue(check.intervalSeconds)],
          [secondsLabel(intl, 'workflow.checkTimeout'), displayValue(check.timeoutSeconds)],
          [t('workflow.failureThreshold'), displayValue(check.failureThreshold)],
          [t('workflow.successThreshold'), displayValue(check.successThreshold)],
          [t('newWorkflow.node.history'), displayValue(check.recordsHistoryLimit)],
          [t('workflow.abortOnFailure'), displayValue(abortOnFailure)],
        ]}
      />
    </>
  )
}

function formatArguments(parts?: string[]) {
  return parts?.map((part) => JSON.stringify(part)).join(', ')
}

function TaskDetails({ template }: NodeConfigurationProps) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const { task, conditionalBranches } = template
  const container = task?.container

  return (
    <>
      <Rows
        title={t('newWorkflow.node.container.title')}
        rows={[
          [t('common.name'), container?.name],
          [t('newWorkflow.node.container.image'), container?.image],
          [t('newWorkflow.node.container.command'), formatArguments(container?.command)],
          [t('fault.field.parameters'), formatArguments(container?.args)],
          [t('workflow.serviceAccount'), task?.serviceAccountName],
          [t('k8s.nodeSelectors'), displayValue(task?.nodeSelector)],
        ]}
      />
      {conditionalBranches?.map(({ target, expression }, index) => (
        <Rows
          key={index}
          title={`${t('newWorkflow.node.conditionalBranches.branch')} ${index + 1}`}
          rows={[
            [t('newWorkflow.node.conditionalBranches.target'), target],
            [t('newWorkflow.node.conditionalBranches.expression'), expression || t('workflow.always')],
          ]}
        />
      ))}
    </>
  )
}

export default function NodeConfiguration({ template }: NodeConfigurationProps) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const { templateType: kind, schedule } = template
  const fault = kind === 'Schedule' ? undefined : workflowExperiment(template).spec

  return (
    <Stack spacing={3} sx={{ '--overview-field-columns': 'min(35%, 11rem) minmax(0, 1fr)', '& dl': { rowGap: 1.5 } }}>
      <Box sx={{ container: 'overview / inline-size' }}>
        <Rows
          rows={[
            [t('workflow.nodeType'), kind],
            [t(kind === 'Suspend' ? 'common.duration' : 'newWorkflow.node.deadline'), template.deadline],
            [t('workflow.children'), displayValue(template.children)],
          ]}
        />
      </Box>
      {kind === 'StatusCheck' && (
        <StatusCheckDetails check={template.statusCheck} abortOnFailure={template.abortWithStatusCheck ?? false} />
      )}
      {kind === 'Task' && <TaskDetails template={template} />}
      {kind === 'Schedule' && schedule && <FaultOverview type="workflowSchedule" spec={{ ...schedule }} />}
      {fault && typeof fault === 'object' && (
        <FaultOverview type="workflowNode" resourceKind={kind} spec={{ ...fault }} />
      )}
    </Stack>
  )
}
