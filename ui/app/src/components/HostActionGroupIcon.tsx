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
import ComputerOutlinedIcon from '@mui/icons-material/ComputerOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import FileOpenIcon from '@mui/icons-material/FileOpen'
import KafkaIcon from '@thesvg/react/apache-kafka'
import RedisIcon from '@thesvg/react/redis'
import type { ReactNode } from 'react'

import { iconByKind } from '@/lib/byKind'

const groupIcons: Partial<Record<string, ReactNode>> = {
  Stress: iconByKind('StressChaos', 'inherit'),
  Disk: iconByKind('DiskChaos', 'inherit'),
  Network: iconByKind('NetworkChaos', 'inherit'),
  Process: iconByKind('ProcessChaos', 'inherit'),
  JVM: iconByKind('JVMChaos', 'inherit'),
  Clock: iconByKind('TimeChaos', 'inherit'),
  Redis: <RedisIcon variant="mono" width="1rem" height="1rem" aria-hidden focusable="false" />,
  Kafka: <KafkaIcon variant="mono" width="1rem" height="1rem" aria-hidden focusable="false" />,
  File: <FileOpenIcon />,
  VM: <ComputerOutlinedIcon />,
  HTTP: iconByKind('HTTPChaos', 'inherit'),
  Custom: <EditOutlinedIcon />,
}

export default function HostActionGroupIcon({ name }: { name: string }) {
  return groupIcons[name] ?? iconByKind('PhysicalMachineChaos', 'inherit')
}
