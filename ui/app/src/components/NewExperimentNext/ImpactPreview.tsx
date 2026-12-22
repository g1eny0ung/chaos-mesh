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
import { isPermissionDenied } from '@/api/queryUtils'
import type { TypesPhysicalMachine, TypesPod } from '@/openapi/index.schemas'
import { Alert, Box, Button, Chip, Divider, LinearProgress, Stack, Typography } from '@mui/joy'
import countBy from 'lodash/countBy'
import { RefreshCwIcon, TriangleAlertIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useIntl } from 'react-intl'

import { isInstant } from '@/components/AutoForm/validation'
import DataTable from '@/components/DataTable'
import ExperimentTypeBadge from '@/components/ExperimentTypeBadge'
import { SectionToggle } from '@/components/FormField/FormSection'
import { RemoteTargetNotice } from '@/components/Scope'
import { estimateSelection, useTargets } from '@/components/Scope/impact'
import { T } from '@/components/T'

import { experimentDefinition } from '@/lib/experimentCatalog'
import type { parseSubmit } from '@/lib/experimentForm'

function Detail({ label, children, warning }: { label: ReactNode; children: ReactNode; warning?: boolean }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'min(38%, 10rem) 1fr', gap: 1 }}>
      <Typography level="body-sm" color={warning ? 'warning' : 'neutral'}>
        {label}
      </Typography>
      <Typography level="body-sm" sx={{ color: 'text.primary' }}>
        {children}
      </Typography>
    </Box>
  )
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <Alert size="sm" color="warning" role="status" startDecorator={<TriangleAlertIcon size={16} />}>
      {children}
    </Alert>
  )
}

interface SelectionProps {
  query: ReturnType<typeof useTargets>
  spec: { mode?: string; value?: string }
  hosts?: boolean
  label?: string
}

function Selection({ query, spec, hosts, label }: SelectionProps) {
  const intl = useIntl()
  const [expanded, setExpanded] = useState(false)
  const { mode = '', value } = spec
  const data: (TypesPod & TypesPhysicalMachine)[] = query.data ?? []
  const count = data.length
  const selected = estimateSelection(count, mode, value)
  const random = mode === 'random-max-percent'
  const ratio = count && selected != null ? selected / count : 0
  const namespaces = countBy(data, 'namespace')
  const namespaceCount = Object.keys(namespaces).length
  // Older dashboards omit nodeName. Only an explicit empty string means unscheduled.
  const { '': pending, ...nodes } = countBy(
    data.filter((pod) => pod.nodeName != null),
    'nodeName',
  )
  const nodeCount = Object.keys(nodes).length
  const candidates = intl.formatMessage({ id: 'newExperiment.impact.candidates' }, { count })

  function distribution(groups: Record<string, number>) {
    const entries = Object.entries(groups)
    const visible = expanded ? entries : entries.slice(0, 3)
    const names = visible.map(([name, n]) => `${name} (${n})`)
    if (visible.length < entries.length) names.push(`+${entries.length - visible.length}`)
    return names.join(' · ')
  }

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
        <Typography level="title-sm">
          <T id={label ?? 'newExperiment.scope.injectionMode'} />
        </Typography>
        <Chip size="sm" variant="outlined">
          {mode}
          {mode === 'fixed' ? ` ${value}` : mode.endsWith('percent') ? ` ${value}%` : ''}
        </Chip>
      </Stack>
      {query.isPending || query.isFetching ? (
        <Typography level="body-sm" role="status">
          <T id="newExperiment.scope.previewLoading" />
        </Typography>
      ) : query.isError || selected == null ? (
        <Warning>
          <T id="newExperiment.impact.unverified" />{' '}
          <T
            id={isPermissionDenied(query.error) ? 'common.insufficientPermissions' : 'newExperiment.scope.previewError'}
          />
        </Warning>
      ) : !count ? (
        <Warning>
          <T id={hosts ? 'newExperiment.scope.noPhysicalMachinesFound' : 'newExperiment.scope.noPodsFound'} />
        </Warning>
      ) : (
        <>
          <Stack spacing={0.75} sx={{ p: 1.5, borderRadius: 'md', bgcolor: 'background.level1' }}>
            <Stack
              direction="row"
              useFlexGap
              sx={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 0.5 }}
            >
              <Typography level="body-sm">
                <T id="newExperiment.impact.selection" />
              </Typography>
              <Typography level="title-sm" color="primary">
                {random && '0–'}
                {intl.formatNumber(selected)} /{' '}
                <T
                  id={hosts ? 'newExperiment.impact.selectionHosts' : 'newExperiment.impact.selectionPods'}
                  values={{ count }}
                />
                {' · '}
                {random && '0%–'}
                {intl.formatNumber(ratio, { style: 'percent', maximumFractionDigits: 1 })}
              </Typography>
            </Stack>
            <LinearProgress determinate value={ratio * 100} aria-hidden />
          </Stack>
          <Detail
            label={<T id="newExperiment.impact.namespaces" values={{ count: namespaceCount }} />}
            warning={namespaceCount > 1}
          >
            {distribution(namespaces)}
          </Detail>
          {(nodeCount > 0 || !!pending) && (
            <Detail label={<T id="newExperiment.impact.nodes" values={{ count: nodeCount }} />}>
              {distribution(nodes)}
              {!!pending && (
                <>
                  {nodeCount > 0 && ' · '}
                  <T id="newExperiment.impact.unassigned" /> ({pending})
                </>
              )}
            </Detail>
          )}
          {!hosts && namespaces['kube-system'] && (
            <Warning>
              <T id="newExperiment.impact.system" />
            </Warning>
          )}
          {mode === 'fixed' && Number(value) > count && (
            <Warning>
              <T id="newExperiment.impact.capped" values={{ count }} />
            </Warning>
          )}
          {mode === 'fixed-percent' && Number(value) < 100 && selected === count && (
            <Warning>
              <T id="newExperiment.impact.rounded" />
            </Warning>
          )}
          {random && (
            <Typography level="body-sm">
              <T id="newExperiment.impact.randomZero" />
            </Typography>
          )}
          <Box>
            <SectionToggle open={expanded} onClick={() => setExpanded(!expanded)}>
              {candidates}
            </SectionToggle>
          </Box>
          {expanded && (
            <DataTable label={candidates} size="sm" stickyHeader scrollSx={{ maxHeight: 240 }}>
              <thead>
                <tr>
                  <th>
                    <T id="common.name" />
                  </th>
                  <th>
                    <T id="k8s.namespace" />
                  </th>
                  <th>
                    <T id={hosts ? 'physic.address' : 'newExperiment.impact.node'} />
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((item) => (
                  <tr key={`${item.namespace}/${item.name}`}>
                    <td>{item.name}</td>
                    <td>{item.namespace}</td>
                    <td>
                      {hosts ? (
                        item.address
                      ) : item.nodeName === '' ? (
                        <T id="newExperiment.impact.unassigned" />
                      ) : (
                        (item.nodeName ?? '—')
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </>
      )}
    </Stack>
  )
}

export default function ImpactPreview({ manifest }: { manifest: ReturnType<typeof parseSubmit> }) {
  const scheduled = manifest.kind === 'Schedule'
  const outer: Record<string, any> = manifest.spec
  const kind = scheduled ? outer.type : manifest.kind
  const field = scheduled && experimentDefinition(kind)?.scheduleField
  const spec = field ? outer[field] : outer
  const hosts = kind === 'PhysicalMachineChaos'
  const network = kind === 'NetworkChaos'
  const peer = network && spec.target?.selector ? spec.target : undefined
  const unrestricted = !peer && !spec.externalTargets?.length
  const local = !spec.remoteCluster && !!spec.selector
  const source = useTargets(hosts ? 'physic' : 'k8s', spec.selector ?? {}, local)
  const target = useTargets('k8s', peer?.selector ?? {}, local && !!peer)
  const queries = !local ? [] : peer ? [source, target] : [source]
  const refreshing = queries.some((q) => q.isFetching)
  const instant =
    isInstant(kind, spec.action) ||
    ['ec2-restart', 'vm-restart', 'node-reset'].includes(spec.action) ||
    // PhysicalMachineChaosSpec.isOneShot treats Linux SIGSTOP (19) as recoverable.
    (hosts &&
      spec.action === 'process' &&
      spec.process?.signal &&
      Number(spec.process.signal) !== 19 &&
      !spec.process.recoverCmd)
  const configured = spec.address?.join(', ') || spec.ec2Instance || spec.vmName || spec.instance
  const ignoresContainerNames = kind === 'KernelChaos' || (kind === 'PodChaos' && spec.action !== 'container-kill')

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Typography level="title-md" component="h2">
          <T id="newExperiment.impact.title" />
        </Typography>
        {local && (
          <Button
            size="sm"
            variant="plain"
            loading={refreshing}
            startDecorator={<RefreshCwIcon size={15} />}
            onClick={() => queries.forEach((q) => void q.refetch({ cancelRefetch: false }))}
          >
            <T id="newExperiment.impact.refresh" />
          </Button>
        )}
      </Stack>
      <Stack spacing={0.75}>
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <ExperimentTypeBadge kind={kind} />
          {spec.action && <Typography level="title-sm">{spec.action}</Typography>}
        </Stack>
        <Typography level="body-sm">
          {manifest.metadata.namespace}/{manifest.metadata.name}
        </Typography>
        <Detail label={<T id="newExperiment.impact.cluster" />}>
          {spec.remoteCluster || <T id="newExperiment.impact.local" />}
        </Detail>
        {scheduled && <Detail label={<T id="resourceOverview.cron" />}>{outer.schedule}</Detail>}
        {(instant || spec.duration) && (
          <Detail label={<T id="common.duration" />}>
            {instant ? <T id="newExperiment.impact.once" /> : spec.duration}
          </Detail>
        )}
        {network && (
          <Detail label={<T id="fault.field.direction" />}>
            <T id={`newExperiment.impact.${unrestricted ? 'allTraffic.' : ''}${spec.direction || 'to'}`} />
          </Detail>
        )}
        {network && !!spec.externalTargets?.length && (
          <Detail label={<T id="fault.field.externalTargets" />}>{spec.externalTargets.join(', ')}</Detail>
        )}
        {!!spec.containerNames?.length &&
          (ignoresContainerNames ? (
            <Warning>
              <T id="newExperiment.impact.wholePod" />
            </Warning>
          ) : (
            <Detail label={<T id="fault.field.containerNames" />}>{spec.containerNames.join(', ')}</Detail>
          ))}
        {configured && <Detail label={<T id="newExperiment.sections.targetScope" />}>{configured}</Detail>}
      </Stack>
      {!instant && !spec.duration && (
        <Warning>
          <T id="newExperiment.impact.continuous" />
        </Warning>
      )}
      {spec.remoteCluster ? (
        <RemoteTargetNotice cluster={spec.remoteCluster} />
      ) : !local ? (
        <Typography level="body-sm">
          <T id="newExperiment.impact.unverified" />
        </Typography>
      ) : (
        <>
          <Divider />
          <Selection
            query={source}
            hosts={hosts}
            spec={spec}
            label={peer ? 'newExperiment.impact.source' : undefined}
          />
          {peer && (
            <>
              <Divider />
              <Selection query={target} spec={peer} label="newExperiment.impact.peer" />
            </>
          )}
          {queries.some((q) => q.isSuccess && q.data?.length) && (
            <Typography level="body-xs">
              <T id={scheduled ? 'newExperiment.impact.scheduled' : 'newExperiment.impact.snapshot'} />
              {!!spec.containerNames?.length && !ignoresContainerNames && (
                <>
                  {' '}
                  <T id="newExperiment.impact.containerHint" />
                </>
              )}
            </Typography>
          )}
        </>
      )}
    </Stack>
  )
}
