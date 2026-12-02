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
  postCommonPhysicalmachines,
  postCommonPods,
} from '@/openapi'
import type { Env } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { Option, Stack, Typography } from '@mui/joy'
import { useQuery } from '@tanstack/react-query'
import { getIn, useFormikContext } from 'formik'
import { useEffect } from 'react'

import { podPhases } from '@/components/AutoForm/data'
import { AutocompleteField, SelectField } from '@/components/FormField'
import MoreOptions from '@/components/MoreOptions'
import { T } from '@/components/T'

import { experimentDefinition } from '@/lib/experimentCatalog'
import {
  type SelectorForm,
  type SelectorSpec,
  encodeSelector,
  fieldsForSelector,
  selectorIssue,
  selectorLabel,
} from '@/lib/selectorSpec'
import { objToArrBySep } from '@/lib/utils'

import DeprecatedAddress from './DeprecatedAddress'
import Expressions from './Expressions'
import Mode from './Mode'
import TargetsTable from './TargetsTable'

interface ScopeProps {
  env: Env
  namespaces: string[]
  autoSelectNamespace?: boolean
  lazyOptions?: boolean
  scope?: string
  modeScope?: string
  previewTitle?: string | React.JSX.Element
}

function useTargets(env: Env, spec: SelectorSpec, enabled: boolean) {
  return useQuery({
    queryKey: ['selector-targets', env, spec],
    queryFn: async ({ signal }) =>
      env === 'k8s' ? postCommonPods(spec, signal) : postCommonPhysicalmachines(spec, signal),
    enabled,
    retry: false,
  })
}

function Scope({
  env,
  namespaces,
  scope = 'selector',
  modeScope = '',
  previewTitle,
  autoSelectNamespace = true,
  lazyOptions,
}: ScopeProps) {
  const { values, initialValues, setFieldValue, touched, submitCount } = useFormikContext()
  const form: SelectorForm = getIn(values, scope) ?? {}
  const enableKubeSystemNS = useSettingStore((state) => state.enableKubeSystemNS)
  const selectedNamespaces = form.namespaces?.join(',') ?? ''
  const metadataQuery = { podNamespaceList: selectedNamespaces }
  const hostMetadataQuery = { physicalMachineNamespaceList: selectedNamespaces }
  const { data: labels } = useQuery({
    queryKey: ['selector-labels', env, selectedNamespaces],
    queryFn: ({ signal }) =>
      env === 'k8s'
        ? getCommonLabels(metadataQuery, signal)
        : getCommonPhysicalmachineLabels(hostMetadataQuery, signal),
    enabled: Boolean(selectedNamespaces),
  })
  const { data: annotations } = useQuery({
    queryKey: ['selector-annotations', env, selectedNamespaces],
    queryFn: ({ signal }) =>
      env === 'k8s'
        ? getCommonAnnotations(metadataQuery, signal)
        : getCommonPhysicalmachineAnnotations(hostMetadataQuery, signal),
    enabled: Boolean(selectedNamespaces),
  })

  const initialSelector: SelectorForm = getIn(initialValues, scope) ?? {}
  const canDefaultNamespace = autoSelectNamespace && !Object.values(initialSelector).some((field) => field?.length)
  const initialResourceNamespace = getIn(initialValues, 'metadata.namespace')
  useEffect(() => {
    if (canDefaultNamespace && namespaces.length === 1) {
      setFieldValue(`${scope}.namespaces`, namespaces)
      if (scope === 'spec.selector' && !initialResourceNamespace) setFieldValue('metadata.namespace', namespaces[0])
    }
  }, [canDefaultNamespace, initialResourceNamespace, namespaces, scope, setFieldValue])

  const issue = selectorIssue(env, form)
  const spec = issue ? {} : encodeSelector(env, form)
  const targetsKey = env === 'k8s' ? 'pods' : 'physicalMachines'
  const hasExplicitTargets = Boolean(form[targetsKey]?.length)
  const targets = useTargets(env, spec, !issue)
  const candidatesSpec = { ...spec }
  delete candidatesSpec[targetsKey]
  if (!candidatesSpec.namespaces?.length && spec[targetsKey]) {
    candidatesSpec.namespaces = Object.keys(spec[targetsKey])
  }
  const candidates = useTargets(env, candidatesSpec, !issue && Boolean(spec[targetsKey]))
  const targetOptions =
    (spec[targetsKey] ? candidates.data : targets.data)?.map((target) => `${target.namespace}:${target.name}`) ?? []

  const fields = fieldsForSelector(env)
  function renderField([key, shape]: (typeof fields)[number]) {
    const name = `${scope}.${key}`
    const error =
      issue?.key === key && (submitCount || getIn(touched, name)) ? `newE.scope.${issue.message}` : undefined
    const label = <T id={selectorLabel(key)} />
    if (shape === 'expressions') return <Expressions key={key} name={name} error={error} />
    if (key === 'podPhaseSelectors') {
      return (
        <SelectField<string[]>
          key={key}
          multiple
          name={name}
          label={label}
          helperText={<T id="newE.scope.phaseSelectorsHelper" />}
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
      hint = 'namespaceSelectorsHelper'
    } else if (shape === 'map') {
      const metadata = key === 'labelSelectors' ? labels : key === 'annotationSelectors' ? annotations : undefined
      options = objToArrBySep(metadata ?? {}, ': ')
      hint = 'mapHelper'
    } else if (shape === 'targets') {
      options = targetOptions
      hint = 'targetsHelper'
    }
    return (
      <AutocompleteField
        key={key}
        name={name}
        freeSolo
        label={label}
        options={options}
        error={Boolean(error)}
        helperText={error ? <T id={error} /> : hint && <T id={`newE.scope.${hint}`} />}
      />
    )
  }

  const status = issue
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
  return (
    <Stack spacing={1.5}>
      {fields.filter(([key]) => key === 'namespaces').map(renderField)}
      {fields.filter(([key]) => key === 'labelSelectors').map(renderField)}
      <MoreOptions lazyMount={lazyOptions}>
        {fields.filter(([key]) => key !== 'namespaces' && key !== 'labelSelectors').map(renderField)}
      </MoreOptions>
      <Mode modeScope={modeScope} scope={scope} />
      <div>
        <Typography fontWeight="md">
          {previewTitle || <T id={`newE.scope.target${env === 'k8s' ? 'Pods' : 'PhysicalMachines'}Preview`} />}
        </Typography>
        <Typography level="body-sm">
          <T
            id={
              hasExplicitTargets
                ? 'newE.scope.explicitTargetsPreviewHelper'
                : `newE.scope.target${env === 'k8s' ? 'Pods' : 'PhysicalMachines'}PreviewHelper`
            }
          />
        </Typography>
      </div>
      {status ? (
        <Typography level="body-sm" role="status">
          <T id={isPermissionDenied(targets.error) ? 'common.insufficientPermissions' : `newE.scope.${status}`} />
        </Typography>
      ) : (
        <TargetsTable env={env} scope={scope} data={targets.data!} />
      )}
    </Stack>
  )
}

interface ConditionalScopeProps extends ScopeProps {
  kind: string
  useHostSelector?: boolean
}

const ConditionalScope = ({ kind, useHostSelector, ...rest }: ConditionalScopeProps) => {
  const disabled = experimentDefinition(kind)?.hasSelector === false

  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)

  if (disabled) {
    return <Typography level="body-sm" color="neutral">{`${kind} does not need to define the scope.`}</Typography>
  }

  if (rest.env === 'physic' && !(useHostSelector ?? useNewPhysicalMachine)) {
    return (
      <Stack spacing={1.5}>
        <DeprecatedAddress name={rest.modeScope ? `${rest.modeScope}.address` : 'address'} />
        <Mode modeScope={rest.modeScope ?? ''} />
      </Stack>
    )
  }

  return <Scope {...rest} />
}

export default ConditionalScope
