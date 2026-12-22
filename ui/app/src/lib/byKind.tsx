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
import styles from '@/icons.module.css'
import AWSIcon from '@thesvg/react/aws'
import GCPIcon from '@thesvg/react/google-cloud'
import JavaIcon from '@thesvg/react/java'
import KubernetesIcon from '@thesvg/react/kubernetes'
import LinuxIcon from '@thesvg/react/linux'
import {
  ArrowRightLeftIcon,
  BlocksIcon,
  BoxIcon,
  CircleCheckIcon,
  ClockArrowRightIcon,
  ClockIcon,
  CpuIcon,
  FlaskConicalIcon,
  FolderIcon,
  GitCommitHorizontalIcon,
  GitForkIcon,
  GlobeIcon,
  HardDriveIcon,
  MonitorIcon,
  NetworkIcon,
  TerminalIcon,
  TimerIcon,
  WaypointsIcon,
  WorkflowIcon,
} from 'lucide-react'
import type { ReactElement } from 'react'
import type { IntlShape } from 'react-intl'

import AzureIcon from '@/components/AzureIcon'

const brand = { className: styles.brand, 'aria-hidden': true }

const kindIcons: Record<string, ReactElement> = {
  k8s: <KubernetesIcon {...brand} variant="mono" />,
  physic: <MonitorIcon />,
  AWSChaos: <AWSIcon {...brand} variant="mono" />,
  AzureChaos: <AzureIcon />,
  BlockChaos: <BlocksIcon />,
  DiskChaos: <HardDriveIcon />,
  DNSChaos: <GlobeIcon />,
  GCPChaos: <GCPIcon {...brand} variant="mono" />,
  HTTPChaos: <ArrowRightLeftIcon />,
  IOChaos: <FolderIcon />,
  JVMChaos: <JavaIcon {...brand} />,
  KernelChaos: <LinuxIcon {...brand} variant="mono" />,
  NetworkChaos: <NetworkIcon />,
  PhysicalMachineChaos: <MonitorIcon />,
  PodChaos: <BoxIcon />,
  ProcessChaos: <TerminalIcon />,
  StressChaos: <CpuIcon />,
  TimeChaos: <ClockArrowRightIcon />,
  Schedule: <ClockIcon />,
  Workflow: <WorkflowIcon />,
  WorkflowNode: <WaypointsIcon />,
  Serial: <GitCommitHorizontalIcon />,
  Parallel: <GitForkIcon />,
  StatusCheck: <CircleCheckIcon />,
  Suspend: <TimerIcon />,
  Task: <TerminalIcon />,
}

export function iconByKind(kind = '') {
  return Object.hasOwn(kindIcons, kind) ? kindIcons[kind] : <FlaskConicalIcon />
}

export function transByKind(kind: string, intl: IntlShape) {
  const id = `newExperiment.target.${kind.replace('Chaos', '').toLowerCase()}.title`
  return intl.formatMessage({ id, defaultMessage: kind })
}
