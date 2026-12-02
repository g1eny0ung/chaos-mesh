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
import { Box, Chip, Stack, Tooltip, Typography } from '@mui/joy'
import truncate from 'lodash/truncate'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import type { AtomFormData } from '@/components/AutoForm/fields'
import { hostActionFields } from '@/components/AutoForm/hostActionForm'
import { kubernetesActionForm, kubernetesActionName } from '@/components/AutoForm/kubernetesActionForm'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { format } from '@/lib/luxon'
import { type SelectorKey, type SelectorSpec, fieldsForSelector, selectorLabel } from '@/lib/selectorSpec'

interface OverviewProps {
  type: 'experiment' | 'schedule' | 'workflow'
  resource: Pick<TypesArchiveDetail, 'kind' | 'kube_object' | 'namespace' | 'uid' | 'created_at'>
}

type Row = [label: string, value: string | string[] | { kind: string } | undefined, emphasis?: 'primary' | 'secondary']
type Spec = Record<string, unknown>

function record(value: unknown): Spec | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Spec
}

function displayValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(', ') || undefined
  if (value && typeof value === 'object') {
    return (
      Object.entries(value)
        .flatMap(([key, item]) => {
          const text = displayValue(item)
          return text || item === '' ? [`${key}=${text ?? ''}`] : []
        })
        .join(' · ') || undefined
    )
  }
  if (value !== undefined && value !== null && value !== '') return String(value)
}

type FaultParameter = { row: Row; actionSpecific: boolean }

function fieldRows(fields: AtomFormData[], spec: Spec, parent = '', actionSpecific = false): FaultParameter[] {
  return fields.flatMap<FaultParameter>(({ label, displayLabel, children, when }) => {
    const value = spec[label]
    if (value == null || label === 'password') return []

    const name = parent + (displayLabel ?? label)
    const belongsToAction = actionSpecific || Boolean(when)
    if (!children) {
      const formatted = displayValue(value)
      return formatted ? [{ row: [name, truncate(formatted, { length: 160 })], actionSpecific: belongsToAction }] : []
    }

    const items = Array.isArray(value) ? value : [value]
    return items.flatMap((item, index) =>
      fieldRows(
        children,
        record(item) ?? {},
        `${name}${items.length > 1 ? ` [${index + 1}]` : ''} / `,
        belongsToAction,
      ),
    )
  })
}

function faultRows(kind: string, action: string | undefined, spec: Spec): FaultParameter[] {
  if (kind === 'PhysicalMachineChaos') {
    const params = action ? fieldRows(hostActionFields(action), record(spec[action]) ?? {}, '', true) : []
    return [
      ...params,
      { row: ['Remote cluster', displayValue(spec.remoteCluster), 'secondary'], actionSpecific: false },
    ]
  }
  const { fields, additional } = kubernetesActionForm(kind, action)
  return [
    ...fieldRows(fields, spec),
    ...fieldRows(additional, spec).map<FaultParameter>(({ row: [label, value], actionSpecific }) => ({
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

function ValueBadge({ value }: { value: string }) {
  const labelRef = useRef<HTMLSpanElement>(null)
  const [truncated, setTruncated] = useState(false)

  useEffect(() => {
    const label = labelRef.current
    if (!label) return

    const observer = new ResizeObserver(() => setTruncated(label.scrollWidth > label.clientWidth))
    observer.observe(label)
    return () => observer.disconnect()
  }, [value])

  return (
    <Tooltip title={truncated ? value : ''} aria-hidden sx={{ maxWidth: 'min(24rem, 90vw)', overflowWrap: 'anywhere' }}>
      <Chip
        component="span"
        size="sm"
        color="neutral"
        variant="outlined"
        aria-hidden={false}
        tabIndex={truncated ? 0 : undefined}
        slotProps={{
          label: {
            ref: labelRef,
            style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
          },
        }}
        sx={{ minWidth: 0, maxWidth: '100%' }}
      >
        {value}
      </Chip>
    </Tooltip>
  )
}

function ValueBadges({ values }: { values: string[] }) {
  return (
    <Stack component="span" direction="row" useFlexGap spacing={0.5} sx={{ flexWrap: 'wrap' }}>
      {[...new Set(values)].map((value) => (
        <ValueBadge key={value} value={value} />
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
      return badges.length ? [[key === 'namespaces' ? key : t(selectorLabel(key)), badges]] : []
    })
  rows.push(
    [t('physic.address'), displayValue(spec.address), 'primary'],
    [t('newE.scope.injectionMode'), displayValue(spec.mode)],
    [t('newE.scope.countOrPercentage'), displayValue(spec.value), 'primary'],
  )
  return rows
}

const fieldLabelSx = { color: 'text.secondary', fontSize: '0.8125rem' } as const

function Rows({ title, rows }: { title?: string; rows: Row[] }) {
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
          m: 0,
          overflowWrap: 'anywhere',
        }}
      >
        {present.map(([label, value, emphasis]) => (
          <Fragment key={label}>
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
          </Fragment>
        ))}
      </Box>
    </Box>
  )
}

export function TargetScopeDetails({ kind, spec }: { kind: string; spec: Spec }) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const peer = kind === 'NetworkChaos' && record(spec.target)
  const scopeRows = targetRows(kind, spec, t)
  const peerRows = peer ? targetRows(kind, peer, t) : []
  if (![...scopeRows, ...peerRows].some(([, value]) => value)) return null
  return (
    <Stack spacing={2}>
      <Rows title={t('resourceOverview.selector')} rows={scopeRows} />
      <Rows title={t('resourceOverview.networkTarget')} rows={peerRows} />
    </Stack>
  )
}

export function FaultOverview({
  resourceKind,
  spec,
  type,
}: {
  resourceKind?: string
  spec: Spec
  type: 'experiment' | 'schedule' | 'workflowNode'
}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const schedule = type === 'schedule'
  const kind = (schedule && typeof spec.type === 'string' ? spec.type : resourceKind) ?? ''
  const definition = experimentDefinition(kind)
  const workflow = schedule && kind === 'Workflow'
  const run = schedule ? record(spec[workflow ? 'workflow' : (definition?.scheduleField ?? '')]) : spec
  const action = typeof run?.action === 'string' ? run.action : undefined
  const policy = displayValue(spec.concurrencyPolicy) ?? 'Forbid'
  const concurrency = policy === 'Allow' || policy === 'Forbid' ? t(`newS.basic.${policy.toLowerCase()}`) : policy
  const targets = run && <TargetScopeDetails kind={kind} spec={run} />
  const parameters = run && !workflow ? faultRows(kind, action, run) : []
  const actionRows = schedule ? [] : parameters.filter(({ actionSpecific }) => actionSpecific).map(({ row }) => row)
  const configurationRows = parameters.filter(({ actionSpecific }) => schedule || !actionSpecific).map(({ row }) => row)
  const configuration = (
    <Rows
      title={t(schedule ? 'resourceOverview.singleRun' : 'resourceOverview.faultConfiguration')}
      rows={[
        [t(workflow ? 'schedules.type' : 'newE.target.faultType'), kind ? { kind } : undefined],
        [
          t('newE.target.faultAction'),
          action && kind !== 'PhysicalMachineChaos' ? kubernetesActionName(action) : action,
        ],
        ...(workflow ? [[t('workflow.entry'), displayValue(run?.entry), 'primary'] as Row] : configurationRows),
        [t('common.duration'), type === 'workflowNode' ? undefined : displayValue(run?.duration), 'primary'],
      ]}
    />
  )

  const actionParameters = <Rows title={t('resourceOverview.actionParameters')} rows={actionRows} />

  if (type === 'workflowNode') {
    return (
      <Stack spacing={2}>
        {targets}
        {configuration}
        {actionParameters}
      </Stack>
    )
  }

  if (actionRows.length) {
    return (
      <Box sx={{ containerType: 'inline-size' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 2,
            '--overview-field-columns': 'fit-content(45%) minmax(0, 1fr)',
            alignItems: 'start',
            '@container (min-width: 36rem)': {
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              '& > div:first-of-type:nth-last-of-type(3)': { gridColumn: '1 / -1' },
            },
            '@container (min-width: 54rem)': {
              display: 'flex',
              gap: 'clamp(1.5rem, 4cqi, 3rem)',
              '& > *': { flex: '1 1 max-content', minWidth: 'min(12rem, 24%)' },
            },
          }}
        >
          {targets}
          {configuration}
          {actionParameters}
        </Box>
      </Box>
    )
  }

  return (
    <Stack
      direction={{ xs: 'column', lg: 'row' }}
      spacing={2}
      useFlexGap
      sx={{
        '& > *': { flex: { lg: 1 }, minWidth: 0 },
        ...(schedule && {
          '--overview-field-columns': 'fit-content(45%) minmax(0, 1fr)',
          justifyContent: { lg: 'space-between' },
          '& > :not(:only-child)': {
            flex: { lg: '0 1 max-content' },
            minWidth: { lg: 'min(11rem, 25%)' },
          },
        }),
      }}
    >
      {targets}
      {schedule && (
        <Rows
          title={t('schedules.single')}
          rows={[
            [t('resourceOverview.cron'), displayValue(spec.schedule), 'primary'],
            [t('newS.basic.concurrencyPolicy'), [concurrency]],
            [t('newS.basic.historyLimit'), displayValue(spec.historyLimit), 'secondary'],
            [t('newS.basic.startingDeadlineSeconds'), displayValue(spec.startingDeadlineSeconds), 'secondary'],
          ]}
        />
      )}
      {configuration}
    </Stack>
  )
}

export default function ResourceOverview({ type, resource }: OverviewProps) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({ id })
  const spec = record(resource.kube_object?.spec) ?? {}
  const metadata = (
    [
      [t('k8s.namespace'), resource.namespace],
      [t('common.uuid'), resource.uid],
      [t('table.created'), resource.created_at && format(resource.created_at, intl.locale)],
    ] satisfies Row[]
  ).filter(([, value]) => value)

  return (
    <Stack spacing={2}>
      {type === 'workflow' ? (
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
      ) : (
        <FaultOverview resourceKind={resource.kind} spec={spec} type={type} />
      )}
      {metadata.length > 0 && (
        <Box sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 1.5 }}>
          <Typography component="h2" level="title-md" fontWeight="lg" sx={{ mb: 1 }}>
            {t('resourceOverview.resourceInformation')}
          </Typography>
          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(3, minmax(0, 1fr))' },
              gap: { xs: 0.75, lg: 2 },
              overflowWrap: 'anywhere',
              m: 0,
            }}
          >
            {metadata.map(([label, value]) => (
              <Box
                key={label}
                sx={{
                  display: { xs: 'grid', lg: 'block' },
                  gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
                  alignItems: 'baseline',
                  columnGap: 2,
                }}
              >
                <Typography component="dt" level="body-xs" sx={fieldLabelSx}>
                  {label}
                </Typography>
                <Typography component="dd" level="body-sm" sx={{ m: 0, color: 'text.primary' }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  )
}
