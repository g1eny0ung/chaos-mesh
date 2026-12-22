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
import type { TypesArchiveDetail } from '@/openapi/index.schemas'
import { Box, Chip, Stack, Typography, chipClasses } from '@mui/joy'
import truncate from 'lodash/truncate'
import type { ReactNode } from 'react'
import type { IntlShape } from 'react-intl'
import { useIntl } from 'react-intl'

import { fieldLabel } from '@/components/AutoForm/fieldMessages'
import type { AtomFormData } from '@/components/AutoForm/formData'
import { hostActionFields } from '@/components/AutoForm/hostActionForm'
import { kubernetesActionForm } from '@/components/AutoForm/kubernetesActionForm'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { normalizeStressngArguments } from '@/lib/kubernetesSpec'
import { format } from '@/lib/luxon'
import { type SelectorKey, type SelectorSpec, fieldsForSelector, selectorLabel } from '@/lib/selectorSpec'

import { displayValue, secondsLabel } from './displayValue'

interface OverviewProps {
  type: 'experiment' | 'schedule' | 'workflow'
  children?: ReactNode
  resource: Pick<TypesArchiveDetail, 'kind' | 'kube_object' | 'namespace' | 'uid' | 'created_at'>
}

type Row = [label: string, value: string | string[] | { kind: string } | undefined, emphasis?: 'primary' | 'secondary']
type Spec = Record<string, unknown>

function record(value: unknown): Spec | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Spec
}

type FaultParameter = { row: Row; actionSpecific: boolean }

function fieldRows(
  intl: IntlShape,
  kind: string,
  fields: AtomFormData[],
  spec: Spec,
  parent = '',
  actionSpecific = false,
): FaultParameter[] {
  return fields.flatMap<FaultParameter>(({ label, children, when }) => {
    const value = spec[label]
    if (value == null || label === 'password') return []

    const name = parent + fieldLabel(intl, label, kind, !!children)
    const belongsToAction = actionSpecific || Boolean(when)
    if (!children) {
      const formatted = displayValue(value)
      return formatted ? [{ row: [name, truncate(formatted, { length: 160 })], actionSpecific: belongsToAction }] : []
    }

    const items = Array.isArray(value) ? value : [value]
    return items.flatMap((item, index) =>
      fieldRows(
        intl,
        kind,
        children,
        record(item) ?? {},
        `${name}${items.length > 1 ? ` [${index + 1}]` : ''} / `,
        belongsToAction,
      ),
    )
  })
}

function faultRows(intl: IntlShape, kind: string, action: string | undefined, spec: Spec): FaultParameter[] {
  if (kind === 'PhysicalMachineChaos') {
    const params = action ? fieldRows(intl, kind, hostActionFields(action), record(spec[action]) ?? {}, '', true) : []
    return [
      ...params,
      {
        row: [fieldLabel(intl, 'remoteCluster', kind), displayValue(spec.remoteCluster), 'secondary'],
        actionSpecific: false,
      },
    ]
  }
  if (kind === 'StressChaos') {
    spec = { ...spec }
    normalizeStressngArguments(spec)
    if (spec.stressngStressors) delete spec.stressors
  }
  const { fields, additional } = kubernetesActionForm(kind, action, spec)
  return [
    ...fieldRows(intl, kind, fields, spec),
    ...fieldRows(intl, kind, additional, spec).map<FaultParameter>(({ row: [label, value], actionSpecific }) => ({
      row: [label, value, 'secondary'],
      actionSpecific,
    })),
  ]
}

function nonEmptyStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item) : []
}

function selectorBadges(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === 'string') return item ? [item] : []

      const expression = record(item)
      const key = expression?.key
      const operator = expression?.operator
      if (typeof key !== 'string' || !key || typeof operator !== 'string' || !operator) return []

      const values = Array.isArray(expression?.values)
        ? expression.values.filter((v) => typeof v === 'string').map((v) => v || '""')
        : []
      if (operator === 'In' || operator === 'NotIn') {
        return values.length ? [`${key} ${operator} (${values.join(', ')})`] : []
      }
      return [`${key} ${operator}`]
    })
  }

  return Object.entries(record(value) ?? {}).flatMap(([key, item]) => {
    if (typeof item === 'string') return [`${key}: ${item || '""'}`]
    return nonEmptyStrings(item).map((name) => `${key}/${name}`)
  })
}

function ValueBadges({ values }: { values: string[] }) {
  return (
    <Stack component="span" direction="row" useFlexGap spacing={0.5} sx={{ flexWrap: 'wrap' }}>
      {[...new Set(values)].map((value) => (
        <Chip
          key={value}
          component="span"
          size="sm"
          color="neutral"
          variant="outlined"
          sx={{ minWidth: 0, maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere', borderRadius: 'sm' }}
        >
          {value}
        </Chip>
      ))}
    </Stack>
  )
}

const selectorOrder: SelectorKey[] = [
  'namespaces',
  'labelSelectors',
  'expressionSelectors',
  'annotationSelectors',
  'fieldSelectors',
  'podPhaseSelectors',
  'nodeSelectors',
  'nodes',
  'pods',
  'physicalMachines',
]
const selectorRank = new Map(selectorOrder.map((key, index) => [key, index]))

function targetRows(kind: string, spec: Spec, t: (id: string) => string): Row[] {
  const selector = spec.selector as SelectorSpec | undefined
  const rows = fieldsForSelector(kind === 'PhysicalMachineChaos' ? 'physic' : 'k8s')
    .sort(
      ([left], [right]) =>
        (selectorRank.get(left) ?? selectorOrder.length) - (selectorRank.get(right) ?? selectorOrder.length),
    )
    .flatMap<Row>(([key]) => {
      const badges = selectorBadges(selector?.[key])
      return badges.length ? [[t(selectorLabel(key)), badges]] : []
    })
  rows.push(
    [t('physic.address'), displayValue(spec.address), 'primary'],
    [t('newExperiment.scope.injectionMode'), displayValue(spec.mode)],
    [t('newExperiment.scope.countOrPercentage'), displayValue(spec.value), 'primary'],
  )
  return rows
}

const fieldLabelSx = { color: 'text.secondary', fontSize: '0.8125rem' } as const
const twoColumns = 'var(--overview-field-columns, repeat(2, minmax(0, 1fr)))'
const threeColumns = { gridTemplateColumns: `${twoColumns} minmax(0, 1fr)` }

export function Rows({ title, rows }: { title?: string; rows: Row[] }) {
  const present = rows.filter(([, value]) => value)
  if (!present.length) return null
  return (
    <Box>
      {title && (
        <Typography component="h2" level="title-md" fontWeight="lg" sx={{ mb: 1 }}>
          {title}
        </Typography>
      )}
      <Box
        component="dl"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'var(--overview-field-columns, minmax(0, 2fr) minmax(0, 3fr))',
          alignItems: 'baseline',
          gap: '0.4rem 1rem',
          '@container overview (min-width: 26rem)': { gridTemplateColumns: twoColumns },
          '@container overview (min-width: 36rem)': threeColumns,
          '@container fault-overview (min-width: 27.5rem)': threeColumns,
          m: 0,
          overflowWrap: 'anywhere',
        }}
      >
        {present.map(([label, value, emphasis]) => (
          <Box
            key={label}
            sx={{
              display: 'contents',
              '@container overview (min-width: 26rem)': { display: 'block' },
              ...(Array.isArray(value) && value.length > 2 && { display: 'block', gridColumn: '1 / -1' }),
            }}
          >
            <Typography component="dt" level="body-xs" sx={fieldLabelSx}>
              {label}
            </Typography>
            <Typography
              component="dd"
              level="body-sm"
              fontWeight={emphasis === 'primary' ? 'lg' : undefined}
              sx={{ m: 0, color: emphasis === 'secondary' ? 'text.secondary' : 'text.primary' }}
            >
              {Array.isArray(value) ? (
                <ValueBadges values={value} />
              ) : typeof value === 'object' ? (
                <ExperimentTypeBadge kind={value.kind} />
              ) : (
                value
              )}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function TargetScopeDetails({ kind, spec }: { kind: string; spec: Spec }) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const peer = kind === 'NetworkChaos' && record(spec.target)
  const scopeRows = targetRows(kind, spec, t)
  const peerRows = peer ? targetRows(kind, peer, t) : []
  return (
    <>
      <Rows title={t('resourceOverview.selector')} rows={scopeRows} />
      <Rows title={t('resourceOverview.networkTarget')} rows={peerRows} />
    </>
  )
}

export function FaultOverview({
  resourceKind,
  spec,
  type,
}: {
  resourceKind?: string
  spec: Spec
  type: 'experiment' | 'schedule' | 'workflowNode' | 'workflowSchedule'
}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const schedule = type === 'schedule' || type === 'workflowSchedule'
  const kind = (schedule && typeof spec.type === 'string' ? spec.type : resourceKind) ?? ''
  const definition = experimentDefinition(kind)
  const workflow = schedule && kind === 'Workflow'
  const field = type === 'workflowSchedule' ? definition?.scheduledNodeField : definition?.scheduleField
  const run = schedule ? record(spec[workflow ? 'workflow' : (field ?? '')]) : spec
  const action = typeof run?.action === 'string' ? run.action : undefined
  const targets = run && <TargetScopeDetails kind={kind} spec={run} />
  const parameters = run && !workflow ? faultRows(intl, kind, action, run) : []
  const actionRows = schedule ? [] : parameters.filter(({ actionSpecific }) => actionSpecific).map(({ row }) => row)
  const configurationRows = parameters.filter(({ actionSpecific }) => schedule || !actionSpecific).map(({ row }) => row)
  const configuration = (
    <Rows
      title={t(schedule ? 'resourceOverview.singleRun' : 'resourceOverview.faultConfiguration')}
      rows={[
        [
          t(workflow ? 'table.type' : 'newExperiment.target.faultType'),
          type === 'workflowNode' ? undefined : kind && { kind },
        ],
        [t('newExperiment.target.faultAction'), action],
        ...(workflow ? [[t('workflow.entry'), displayValue(run?.entry), 'primary'] as Row] : configurationRows),
        [t('common.duration'), type === 'workflowNode' ? undefined : displayValue(run?.duration), 'primary'],
      ]}
    />
  )

  const scheduleSettings = schedule && (
    <Rows
      title={t('schedules.single')}
      rows={[
        [t('resourceOverview.cron'), displayValue(spec.schedule), 'primary'],
        [t('newSchedule.basic.concurrencyPolicy'), [displayValue(spec.concurrencyPolicy) ?? 'Forbid']],
        [t('newSchedule.basic.historyLimit'), displayValue(spec.historyLimit), 'secondary'],
        [
          secondsLabel(intl, 'newSchedule.basic.startingDeadlineSeconds'),
          displayValue(spec.startingDeadlineSeconds),
          'secondary',
        ],
      ]}
    />
  )

  const sections = (
    <>
      {targets}
      {scheduleSettings}
      {configuration}
      <Rows title={t('resourceOverview.actionParameters')} rows={actionRows} />
    </>
  )

  return type === 'workflowNode' || type === 'workflowSchedule' ? <Stack spacing={2}>{sections}</Stack> : sections
}

export default function ResourceOverview({ type, resource, children }: OverviewProps) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const spec = record(resource.kube_object?.spec) ?? {}
  return (
    <Stack
      sx={{
        container: 'overview / inline-size',
        ...(type !== 'workflow' && {
          containerName: 'overview fault-overview',
          [`& .${chipClasses.root}`]: { whiteSpace: 'normal' },
        }),
        flexGrow: 1,
        p: { xs: 1.5, sm: 2 },
        '--section-spacing': { xs: '0.75rem', sm: 'clamp(1rem, 2.6dvh, 1.5rem)' },
        gap: 'var(--section-spacing)',
        '& > * + *': { borderTop: '1px solid', borderColor: 'divider', pt: 'var(--section-spacing)' },
      }}
    >
      {type !== 'workflow' && <FaultOverview resourceKind={resource.kind} spec={spec} type={type} />}
      {children ??
        (type === 'workflow' && (
          <Rows
            rows={[
              [t('workflow.entry'), displayValue(spec.entry), 'primary'],
              [
                t('workflow.templates'),
                Array.isArray(spec.templates) ? String(spec.templates.length) : undefined,
                'secondary',
              ],
            ]}
          />
        ))}
      <Rows
        title={t('resourceOverview.resourceInformation')}
        rows={[
          [t('k8s.namespace'), resource.namespace],
          [t('common.uuid'), resource.uid],
          [t('table.created'), resource.created_at && format(resource.created_at, intl.locale)],
        ]}
      />
    </Stack>
  )
}
