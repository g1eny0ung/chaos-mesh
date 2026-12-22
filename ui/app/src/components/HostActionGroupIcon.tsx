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
import styles from '@/icons.module.css'
import KafkaIcon from '@thesvg/react/apache-kafka'
import RedisIcon from '@thesvg/react/redis'
import { FileIcon, LaptopIcon, PencilIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { iconByKind } from '@/lib/byKind'

const groupIcons: Partial<Record<string, ReactNode>> = {
  Stress: iconByKind('StressChaos'),
  Disk: iconByKind('DiskChaos'),
  Network: iconByKind('NetworkChaos'),
  Process: iconByKind('ProcessChaos'),
  JVM: iconByKind('JVMChaos'),
  Clock: iconByKind('TimeChaos'),
  Redis: <RedisIcon variant="mono" className={styles.brand} aria-hidden />,
  Kafka: <KafkaIcon variant="mono" className={styles.brand} aria-hidden />,
  File: <FileIcon />,
  VM: <LaptopIcon />,
  HTTP: iconByKind('HTTPChaos'),
  Custom: <PencilIcon />,
}

export default function HostActionGroupIcon({ name }: { name: string }) {
  return groupIcons[name] ?? iconByKind('PhysicalMachineChaos')
}
