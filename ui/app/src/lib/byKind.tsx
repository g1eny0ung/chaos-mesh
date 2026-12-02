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
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import HttpOutlinedIcon from '@mui/icons-material/HttpOutlined'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import LanguageOutlinedIcon from '@mui/icons-material/LanguageOutlined'
import LinearScaleIcon from '@mui/icons-material/LinearScale'
import MemoryOutlinedIcon from '@mui/icons-material/MemoryOutlined'
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined'
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined'
import TimelapseIcon from '@mui/icons-material/Timelapse'
import { SvgIcon } from '@mui/joy'
import AWSIcon from '@thesvg/react/aws'
import GCPIcon from '@thesvg/react/google-cloud'
import KubernetesIcon from '@thesvg/react/kubernetes'
import type { IntlShape } from 'react-intl'

import { T } from '@/components/T'

import DiskIcon from '@/images/chaos/disk.svg?react'
import BlockDeviceIcon from '@/images/chaos/io.svg?react'
import JavaIcon from '@/images/chaos/java.svg?react'
import LinuxKernelIcon from '@/images/chaos/kernel.svg?react'
import PodLifecycleIcon from '@/images/chaos/pod.svg?react'

import { experimentDefinition } from './experimentCatalog'

const materialIcons = new Map([
  ['physic', StorageOutlinedIcon],
  ['PhysicalMachineChaos', StorageOutlinedIcon],
  ['DNSChaos', LanguageOutlinedIcon],
  ['IOChaos', FolderOutlinedIcon],
  ['HTTPChaos', HttpOutlinedIcon],
  ['NetworkChaos', HubOutlinedIcon],
  ['ProcessChaos', TerminalOutlinedIcon],
  ['StressChaos', MemoryOutlinedIcon],
  ['TimeChaos', ScheduleOutlinedIcon],
  ['Schedule', ScheduleOutlinedIcon],
  ['Workflow', AccountTreeOutlinedIcon],
])

const kindIconFontSize = {
  small: 'var(--joy-fontSize-xl)',
  medium: 'var(--joy-fontSize-xl2)',
  large: 'var(--joy-fontSize-xl3)',
  inherit: 'var(--Icon-fontSize, var(--joy-fontSize-xl2))',
}
const workflowIconFontSize = { small: '1.25rem', medium: '1.5rem', large: '2.1875rem', inherit: 'inherit' }

export function iconByKind(kind: string, size: 'small' | 'inherit' | 'medium' | 'large' = 'medium') {
  const MaterialIcon = materialIcons.get(kind)

  if (MaterialIcon) {
    return (
      <MaterialIcon
        sx={{ color: 'var(--Icon-color, var(--joy-palette-text-icon))', fontSize: kindIconFontSize[size] }}
      />
    )
  }

  let icon

  switch (kind) {
    case 'k8s':
      icon = <KubernetesIcon variant="mono" />
      break
    case 'AWSChaos':
      icon = <AWSIcon variant="mono" />
      break
    case 'BlockChaos':
      icon = <BlockDeviceIcon />
      break
    case 'DiskChaos':
      icon = <DiskIcon />
      break
    case 'GCPChaos':
      icon = <GCPIcon variant="mono" />
      break
    case 'JVMChaos':
      icon = <JavaIcon />
      break
    case 'KernelChaos':
      icon = <LinuxKernelIcon />
      break
    case 'PodChaos':
      icon = <PodLifecycleIcon />
      break
    case 'Serial':
      return <LinearScaleIcon sx={{ fontSize: workflowIconFontSize[size] }} />
    case 'Parallel':
      return (
        <LinearScaleIcon
          sx={{ fontSize: workflowIconFontSize[size], transform: 'rotate(90deg)', transformOrigin: 'center' }}
        />
      )
    case 'StatusCheck':
      return <CheckCircleRoundedIcon sx={{ fontSize: workflowIconFontSize[size] }} />
    case 'Suspend':
      return <TimelapseIcon sx={{ fontSize: workflowIconFontSize[size] }} />
  }

  if (!icon && experimentDefinition(kind)) {
    return <ScienceOutlinedIcon sx={{ fontSize: kindIconFontSize[size] }} />
  }

  return (
    <SvgIcon
      size={size === 'small' ? 'sm' : size === 'large' ? 'lg' : 'md'}
      fontSize={size === 'inherit' ? 'inherit' : undefined}
    >
      {icon}
    </SvgIcon>
  )
}

export function transByKind(kind: string): React.ReactElement
export function transByKind(kind: string, intl: IntlShape): string
export function transByKind(kind: string, intl?: IntlShape) {
  let id: string

  if (kind === 'Workflow') {
    id = 'workflows.title'
  } else if (kind === 'Schedule') {
    id = 'schedules.title'
  } else {
    id = `newE.target.${kind.replace('Chaos', '').toLowerCase()}.title`
  }

  return intl ? intl.formatMessage({ id, defaultMessage: kind }) : <T id={id} defaultMessage={kind} />
}
