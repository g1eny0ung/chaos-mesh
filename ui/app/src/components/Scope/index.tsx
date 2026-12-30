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
import { isPermissionDenied } from '@/api/queryUtils'
import {
  getCommonAnnotations,
  getCommonLabels,
  getCommonPhysicalmachineAnnotations,
  getCommonPhysicalmachineLabels,
} from '@/openapi'
import type { Env } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { Alert, Option, Stack, Typography } from '@mui/joy'
import { useQuery } from '@tanstack/react-query'
import { ScanSearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { type FieldError, get, useFormContext, useFormState, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { AutocompleteField, LabelField, SelectField } from '@/components/FormField'
import { FormSection, SectionToggle } from '@/components/FormField/FormSection'
import { T } from '@/components/T'

import {
  type SelectorForm,
  encodeSelector,
  fieldsForSelector,
  objToArrBySep,
  selectorIssue,
  selectorLabel,
} from '@/lib/selectorSpec'

import Expressions from './Expressions'
import Mode from './Mode'
import TargetsTable from './TargetsTable'
import { estimateSelection, useTargets } from './impact'

const podPhases = ['Pending', 'Running', 'Succeeded', 'Failed', 'Unknown']

interface ScopeProps {
  env: Env
  namespaces: string[]
  remoteCluster?: string
  autoSelectNamespace?: boolean
  configuration?: boolean
  prefix?: string
}

export function RemoteTargetNotice({ cluster }: { cluster: string }) {
  return (
    <Alert role="status" color="warning" size="sm" sx={{ overflowWrap: 'anywhere' }}>
      <T id="newExperiment.scope.remoteUnverified" values={{ cluster }} />
    </Alert>
  )
}

function Scope({ env, namespaces, remoteCluster, prefix = '', autoSelectNamespace = true, configuration }: ScopeProps) {
  const intl = useIntl()
  const { getValues, setValue, trigger } = useFormContext()
  const path = prefix ? prefix + '.' : ''
  const scope = path + 'selector'
  const { defaultValues, errors, submitCount, touchedFields } = useFormState({ name: scope })
  const form: SelectorForm = useWatch({ name: scope }) ?? {}
  const [mode, value] = useWatch({ name: [path + 'mode', path + 'value'] })
  const enableKubeSystemNS = useSettingStore((state) => state.enableKubeSystemNS)
  const initialSelector: SelectorForm = get(defaultValues, scope) ?? {}
  const fields = fieldsForSelector(env)
  const advanced = fields.filter(([key]) => key !== 'namespaces' && key !== 'labelSelectors')
  const [expanded, setExpanded] = useState(() => advanced.some(([key]) => !!initialSelector[key]?.length))
  const [preview, setPreview] = useState(false)
  const selectedNamespaces = form.namespaces?.join(',') ?? ''
  const metadataQuery = { podNamespaceList: selectedNamespaces }
  const hostMetadataQuery = { physicalMachineNamespaceList: selectedNamespaces }
  const { data: labels } = useQuery({
    queryKey: ['selector-labels', env, selectedNamespaces],
    queryFn: ({ signal }) =>
      env === 'k8s'
        ? getCommonLabels(metadataQuery, signal)
        : getCommonPhysicalmachineLabels(hostMetadataQuery, signal),
    enabled: !remoteCluster && Boolean(selectedNamespaces),
  })
  const { data: annotations } = useQuery({
    queryKey: ['selector-annotations', env, selectedNamespaces],
    queryFn: ({ signal }) =>
      env === 'k8s'
        ? getCommonAnnotations(metadataQuery, signal)
        : getCommonPhysicalmachineAnnotations(hostMetadataQuery, signal),
    enabled: !remoteCluster && expanded && Boolean(selectedNamespaces),
  })
  const canDefaultNamespace =
    !remoteCluster && autoSelectNamespace && !Object.values(initialSelector).some((field) => field?.length)
  useEffect(() => {
    if (!canDefaultNamespace || namespaces.length !== 1) return
    const namespacePath = `${scope}.namespaces`
    if (!getValues(namespacePath)?.length) setValue(namespacePath, namespaces, { shouldValidate: true })
    if (prefix === 'spec' && !getValues('metadata.namespace')) {
      setValue('metadata.namespace', namespaces[0])
    }
  }, [canDefaultNamespace, namespaces, prefix, scope, getValues, setValue])

  const issue = selectorIssue(env, form, defaultValues?.templateType ? initialSelector : undefined)
  // Fixing one field may move the selector error to another, e.g. explicit pods replace a namespace.
  const scopeErrors: Record<string, FieldError> = get(errors, scope) ?? {}
  const errorKey = Object.keys(scopeErrors)[0]
  const error = scopeErrors[errorKey]
  const message = error?.root?.message ?? error?.message
  const expected = issue && intl.formatMessage({ id: 'newExperiment.scope.' + issue.message })
  useEffect(() => {
    if (!errorKey && !submitCount) return
    if (errorKey !== issue?.key || message !== expected) void trigger(scope)
  }, [scope, errorKey, issue?.key, message, expected, submitCount, trigger])
  if (submitCount && !expanded && advanced.some(([key]) => key === issue?.key)) {
    setExpanded(true)
  }
  const inheritedNamespace = env === 'k8s' && !issue && !form.namespaces?.length && !form.pods?.length
  const spec = issue ? {} : encodeSelector(env, form)
  const targetsKey = env === 'k8s' ? 'pods' : 'physicalMachines'
  const hasExplicitTargets = Boolean(form[targetsKey]?.length)
  const targets = useTargets(env, spec, !remoteCluster && !issue && !inheritedNamespace)
  const candidatesSpec = { ...spec }
  delete candidatesSpec[targetsKey]
  if (!candidatesSpec.namespaces?.length && spec[targetsKey]) {
    candidatesSpec.namespaces = Object.keys(spec[targetsKey])
  }
  const candidates = useTargets(env, candidatesSpec, !remoteCluster && expanded && Boolean(spec[targetsKey]))

  function renderField([key, shape]: (typeof fields)[number]) {
    const name = `${scope}.${key}`
    const label = <T id={selectorLabel(key)} />
    if (shape === 'expressions') {
      const error =
        issue?.key === key && (submitCount || get(touchedFields, name))
          ? `newExperiment.scope.${issue.message}`
          : undefined
      return <Expressions key={key} name={name} error={error} />
    }
    if (key === 'podPhaseSelectors') {
      return (
        <SelectField
          key={key}
          multiple
          name={name}
          label={label}
          helperText={<T id="newExperiment.scope.phaseSelectorsHelper" />}
        >
          {podPhases.map((phase) => (
            <Option key={phase} value={phase}>
              {phase}
            </Option>
          ))}
        </SelectField>
      )
    }

    let options: string[] = []
    let hint: string | undefined
    if (key === 'namespaces') {
      options = enableKubeSystemNS ? namespaces : namespaces.filter((ns) => ns !== 'kube-system')
      if (!configuration) hint = 'namespaceSelectorsHelper'
    } else if (shape === 'map') {
      const metadata = key === 'labelSelectors' ? labels : key === 'annotationSelectors' ? annotations : undefined
      options = objToArrBySep(metadata ?? {}, ': ')
      if (!configuration || key !== 'labelSelectors') hint = 'mapHelper'
    } else if (shape === 'targets') {
      const data = spec[targetsKey] ? candidates.data : targets.data
      options = data?.map((target) => `${target.namespace}:${target.name}`) ?? []
      hint = 'targetsHelper'
    }
    return (
      <AutocompleteField
        key={key}
        name={name}
        freeSolo
        label={label}
        options={remoteCluster ? [] : options}
        placeholder={
          configuration && key === 'labelSelectors'
            ? intl.formatMessage({ id: 'newExperiment.scope.labelExample' })
            : undefined
        }
        helperText={hint && <T id={`newExperiment.scope.${hint}`} />}
      />
    )
  }

  const status = inheritedNamespace
    ? 'workflowNamespace'
    : issue
      ? 'previewIncomplete'
      : targets.isError
        ? 'previewError'
        : targets.isPending
          ? 'previewLoading'
          : !targets.data?.length
            ? env === 'k8s'
              ? 'noPodsFound'
              : 'noPhysicalMachinesFound'
            : undefined
  const count = targets.data?.length ?? 0
  const selected = estimateSelection(count, mode, value)
  const namespaceCount = useMemo(() => new Set(targets.data?.map((target) => target.namespace)).size, [targets.data])
  const summary = !status && (
    <Typography level="body-sm" role="status" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.5 }}>
      <span>
        <T id="newExperiment.impact.matched" values={{ count, namespaces: namespaceCount }} />
      </span>
      {selected !== undefined && (
        <Typography fontWeight="md">
          <T
            id={mode === 'random-max-percent' ? 'newExperiment.impact.random' : 'newExperiment.impact.estimated'}
            values={{
              selected,
              percent: intl.formatNumber(selected / count, { style: 'percent', maximumFractionDigits: 1 }),
            }}
          />
        </Typography>
      )}
    </Typography>
  )
  const common = (
    <>
      {fields.filter(([key]) => key === 'namespaces').map(renderField)}
      {fields.filter(([key]) => key === 'labelSelectors').map(renderField)}
    </>
  )
  const toggle = (
    <SectionToggle open={expanded} onClick={() => setExpanded(!expanded)}>
      <T id="newExperiment.scope.moreSelectors" />
    </SectionToggle>
  )
  const title = <T id={`newExperiment.scope.target${env === 'k8s' ? 'Pods' : 'PhysicalMachines'}Preview`} />
  const details = (
    <>
      {(!configuration || !status) && (
        <Typography level="body-sm">
          <T
            id={
              hasExplicitTargets
                ? 'newExperiment.scope.explicitTargetsPreviewHelper'
                : `newExperiment.scope.target${env === 'k8s' ? 'Pods' : 'PhysicalMachines'}PreviewHelper`
            }
          />
        </Typography>
      )}
      {status ? (
        <Typography level="body-sm" role="status">
          <T
            id={isPermissionDenied(targets.error) ? 'common.insufficientPermissions' : `newExperiment.scope.${status}`}
          />
        </Typography>
      ) : (
        <TargetsTable env={env} scope={scope} data={targets.data!} />
      )}
    </>
  )

  if (configuration) {
    return (
      <FormSection icon={<ScanSearchIcon />} title="newExperiment.sections.targetScope" action={toggle}>
        {common}
        {expanded && advanced.map(renderField)}
        <Mode modeScope={prefix}>
          {!remoteCluster && !status && (
            <SectionToggle open={preview} onClick={() => setPreview(!preview)}>
              {title}
            </SectionToggle>
          )}
        </Mode>
        {!remoteCluster && summary}
        {!remoteCluster && (preview || status) && details}
      </FormSection>
    )
  }
  return (
    <Stack spacing={1.5}>
      {common}
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        {toggle}
      </Stack>
      {expanded && advanced.map(renderField)}
      <Mode modeScope={prefix} />
      {remoteCluster ? (
        <RemoteTargetNotice cluster={remoteCluster} />
      ) : (
        <>
          <Typography fontWeight="md">{title}</Typography>
          {summary}
          {details}
        </>
      )}
    </Stack>
  )
}

interface ConditionalScopeProps extends ScopeProps {
  useHostSelector?: boolean
}

const ConditionalScope = ({ useHostSelector, ...rest }: ConditionalScopeProps) => {
  if (rest.env === 'physic' && !useHostSelector) {
    const fields = (
      <>
        {rest.remoteCluster && !rest.configuration && <RemoteTargetNotice cluster={rest.remoteCluster} />}
        <LabelField
          name={rest.prefix ? `${rest.prefix}.address` : 'address'}
          label={<T id="physic.address" />}
          helperText={<T id="physic.addressHelper" />}
        />
        <Mode modeScope={rest.prefix ?? ''} />
      </>
    )
    return rest.configuration ? (
      <FormSection title="newExperiment.sections.targetScope" icon={<ScanSearchIcon />}>
        {fields}
      </FormSection>
    ) : (
      <Stack spacing={1.5}>{fields}</Stack>
    )
  }

  return <Scope {...rest} />
}

export default ConditionalScope
