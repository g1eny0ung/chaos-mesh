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
import { Stale } from '@/api/queryUtils'
import { useGetCommonChaosAvailableNamespaces } from '@/openapi'
import { useExperimentActions, useExperimentStore } from '@/zustand/experiment'
import { useSettingStore } from '@/zustand/setting'
import { Box, Button, Option, Skeleton, Stack, Typography } from '@mui/joy'
import { ArrowRightIcon, CircleCheckIcon, FileTextIcon, PencilIcon } from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { isInstant } from '@/components/AutoForm/validation'
import { Form, FormDraft, LabelField, SelectField, TextField, useZodForm } from '@/components/FormField'
import { FormSection, SectionToggle } from '@/components/FormField/FormSection'
import PanelCard from '@/components/PanelCard'
import ScheduleFields from '@/components/Schedule/ScheduleFields'
import { data as scheduleSpecificData } from '@/components/Schedule/types'
import Scope, { RemoteTargetNotice } from '@/components/Scope'
import { T } from '@/components/T'

import { experimentDefinition } from '@/lib/experimentCatalog'
import { type ExperimentFormValues, defaultNamespace } from '@/lib/experimentForm'
import { usesPhysicalMachineSelector } from '@/lib/physicalMachineSpec'

import basicData, { schema as basicSchema } from './data/basic'
import Scheduler from './form/Scheduler'

interface Step2Props {
  onDraft: (values: ExperimentFormValues) => void
  inSchedule?: boolean
  remoteCluster?: string
}

function BasicInformation({ hasSelector, namespaces }: { hasSelector: boolean; namespaces?: string[] }) {
  const { getValues } = useFormContext<ExperimentFormValues>()
  const selected = useWatch({ name: 'spec.selector.namespaces' })
  const [expanded, setExpanded] = useState(() => {
    const { labels, annotations } = getValues('metadata')
    return !!(labels?.length || annotations?.length)
  })
  const intl = useIntl()

  return (
    <FormSection
      title="newExperiment.sections.basicInformation"
      icon={<FileTextIcon />}
      action={
        <SectionToggle open={expanded} onClick={() => setExpanded(!expanded)}>
          <T id="newExperiment.basic.labelsAndAnnotations" />
        </SectionToggle>
      }
    >
      <TextField name="metadata.name" label={<T id="common.name" />} />
      <SelectField name="metadata.namespace" label={<T id="newExperiment.basic.resourceNamespace" />}>
        <Option value="">
          <T
            id="newExperiment.basic.autoNamespace"
            values={{ name: defaultNamespace(hasSelector, { selector: { namespaces: selected } }) }}
          />
        </Option>
        {namespaces?.map((n) => (
          <Option key={n} value={n}>
            {n}
          </Option>
        ))}
      </SelectField>
      {expanded &&
        ['labels', 'annotations'].map((key) => (
          <LabelField
            key={key}
            name={`metadata.${key}`}
            label={<T id={`k8s.${key}`} />}
            placeholder={intl.formatMessage(
              { id: 'common.optionalExample' },
              { example: key === 'labels' ? 'team: platform' : 'owner: qa' },
            )}
            helperText={<T id="common.isKVHelperText" />}
          />
        ))}
    </FormSection>
  )
}

function Step2({ inSchedule = false, remoteCluster, onDraft }: Step2Props) {
  const { step1, step2, env, kindAction, basic } = useExperimentStore()
  const { confirmConfiguration, editConfiguration } = useExperimentActions()
  const [kind] = kindAction
  const definition = experimentDefinition(kind)
  const hasDuration = definition?.hasDuration !== false
  const instant = isInstant(...kindAction)
  const [continuous, setContinuous] = useState(() => !inSchedule && !instant && !!basic.spec && !basic.spec.duration)
  const scopeDisabled = definition?.hasSelector === false
  const useNewPhysicalMachine = useSettingStore((state) => state.useNewPhysicalMachine)
  const useHostSelector = usesPhysicalMachineSelector(basic.spec ?? {}, useNewPhysicalMachine)
  const schema = basicSchema({
    env,
    scopeDisabled,
    useHostSelector,
    scheduled: inSchedule,
    durationRequired: hasDuration && !instant && !continuous,
  })
  const init = useMemo<ExperimentFormValues>(() => {
    const spec = { ...basicData.spec, ...(basic.spec ?? (inSchedule && scheduleSpecificData)) }
    return {
      metadata: { ...basicData.metadata, ...basic.metadata },
      spec: { ...spec, selector: { ...basicData.spec.selector, ...spec.selector } },
    }
  }, [basic, inSchedule])

  const form = useZodForm(init, schema)
  const submit = ({ metadata, spec }: ExperimentFormValues) => {
    confirmConfiguration({
      metadata: { ...metadata, name: metadata.name.trim() },
      spec: { ...spec, duration: spec.duration?.trim() },
    })
  }
  const { data: namespaces } = useGetCommonChaosAvailableNamespaces({ query: { staleTime: Stale.DAY } })

  return (
    <PanelCard sx={{ p: step2 ? 1.5 : undefined }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography
          level="title-md"
          component="h2"
          startDecorator={step2 && <CircleCheckIcon color="var(--joy-palette-success-500)" />}
        >
          <T id={inSchedule ? 'newSchedule.titleStep2' : 'newExperiment.sections.configuration'} />
        </Typography>
        {step2 && (
          <Button size="sm" variant="plain" color="neutral" startDecorator={<PencilIcon />} onClick={editConfiguration}>
            <T id="common.edit" />
          </Button>
        )}
      </Stack>
      {remoteCluster && !(step1 && step2) && <RemoteTargetNotice cluster={remoteCluster} />}
      <Box hidden={step2}>
        <Form methods={form} onSubmit={submit}>
          <FormDraft onChange={onDraft} />
          <BasicInformation hasSelector={env === 'k8s' && !scopeDisabled} namespaces={namespaces} />
          {!scopeDisabled &&
            (namespaces || remoteCluster ? (
              <Scope
                configuration
                env={env}
                namespaces={namespaces ?? []}
                remoteCluster={remoteCluster}
                scope="spec.selector"
                modeScope="spec"
                useHostSelector={useHostSelector}
                autoSelectNamespace={env !== 'physic' || !basic.spec}
              />
            ) : (
              <Skeleton variant="rectangular" height={160} />
            ))}
          {inSchedule && <ScheduleFields scope="spec" />}
          {hasDuration && (
            <Scheduler inSchedule={inSchedule} continuous={continuous} onContinuousChange={setContinuous} />
          )}
          <Box sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider', textAlign: 'right' }}>
            <Button type="submit" endDecorator={<ArrowRightIcon />}>
              <T id="newExperiment.confirmConfiguration" />
            </Button>
          </Box>
        </Form>
      </Box>
    </PanelCard>
  )
}

export default memo(Step2)
