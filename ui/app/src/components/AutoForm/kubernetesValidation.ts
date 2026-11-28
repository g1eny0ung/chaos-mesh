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
import type { FormikValues } from 'formik'
import * as Yup from 'yup'

import { dnsStaticSchema } from '@/components/NewExperimentNext/data/dns'
import { scopeSchema } from '@/components/Scope/schema'

const AWSChaosCommonSchema = Yup.object({
  awsRegion: Yup.string().required('The region is required'),
  ec2Instance: Yup.string().required('The ID of the EC2 instance is required'),
})

const patternsSchema = Yup.array().of(Yup.string()).required('The patterns is required')

const GCPChaosCommonSchema = Yup.object({
  project: Yup.string().required('The project is required'),
  zone: Yup.string().required('The zone is required'),
  instance: Yup.string().required('The instance is required'),
})

const httpSchema = Yup.object({
  port: Yup.number().integer().min(1).required('Enter a positive port number.'),
  target: Yup.string().oneOf(['Request', 'Response']).required('Select an HTTP target.'),
})

const actionSchemas: Record<string, Record<string, Yup.AnyObjectSchema>> = {
  BlockChaos: {
    delay: Yup.object({
      volumeName: Yup.string().required('The volume name is required'),
      delay: Yup.object({ latency: Yup.string().required('The latency is required') }),
    }),
  },
  AWSChaos: {
    'ec2-stop': AWSChaosCommonSchema,
    'ec2-restart': AWSChaosCommonSchema,
    'detach-volume': AWSChaosCommonSchema.shape({
      deviceName: Yup.string().required('The device name is required'),
      volumeID: Yup.string().required('The ID of the EBS volume is required'),
    }),
  },
  DNSChaos: {
    error: Yup.object({
      patterns: patternsSchema,
    }),
    random: Yup.object({
      patterns: patternsSchema,
    }),
    static: dnsStaticSchema,
  },
  GCPChaos: {
    'node-stop': GCPChaosCommonSchema,
    'node-reset': GCPChaosCommonSchema,
    'disk-loss': GCPChaosCommonSchema.shape({
      deviceNames: Yup.array().of(Yup.string()).required('At least one device name is required'),
    }),
  },
  IOChaos: {
    latency: Yup.object({
      delay: Yup.string().required('The delay is required'),
    }),
    fault: Yup.object({
      errno: Yup.number().min(0).required('The errno is required'),
    }),
    attrOverride: Yup.object({
      attr: Yup.object().default(undefined),
    }),
  },
  HTTPChaos: { default: httpSchema },
  NetworkChaos: {
    loss: Yup.object({
      loss: Yup.object({
        loss: Yup.string().required('The loss is required'),
      }),
    }),
    delay: Yup.object({
      delay: Yup.object({
        latency: Yup.string().required('The latency is required'),
      }),
    }),
    duplicate: Yup.object({
      duplicate: Yup.object({
        duplicate: Yup.string().required('The duplicate is required'),
      }),
    }),
    corrupt: Yup.object({
      corrupt: Yup.object({
        corrupt: Yup.string().required('The corrupt is required'),
      }),
    }),
    bandwidth: Yup.object({
      bandwidth: Yup.object({
        rate: Yup.string().required('The rate of bandwidth is required'),
      }),
    }),
  },
  PodChaos: {
    'pod-kill': Yup.object({
      gracePeriod: Yup.number().min(0, 'Grace period must be non-negative integer'),
    }),
    'container-kill': Yup.object({
      containerNames: Yup.array().of(Yup.string()).required('At least one container name is required'),
    }),
  },
  TimeChaos: {
    default: Yup.object({
      timeOffset: Yup.string().required('The time offset is required'),
    }),
  },
}

export function kubernetesActionSchema(kind: string, action?: string) {
  const schema = actionSchemas[kind]?.[action || 'default']
  if (kind === 'NetworkChaos') {
    return (schema ?? Yup.object()).shape({ target: Yup.object({ selector: scopeSchema('k8s') }).default(undefined) })
  }
  return schema
}

export function validateKubernetesAction(kind: string, values: FormikValues) {
  if (kind !== 'StressChaos') return {}
  const { stressors, stressngStressors } = values
  if (typeof stressngStressors === 'string' && stressngStressors.trim()) return {}
  if (Number(stressors?.cpu?.workers) > 0 || Number(stressors?.memory?.workers) > 0) return {}

  const workers = 'Enter a positive CPU or memory worker count, or supply stress-ng options.'
  return { stressors: { cpu: { workers }, memory: { workers } } }
}
