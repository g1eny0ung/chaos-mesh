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
import experiments from '@/chaosForms/experiments'
import groupBy from 'lodash/groupBy'
import startCase from 'lodash/startCase'

const actions = experiments.PhysicalMachineChaos.actions
type HostAction = (typeof actions)[number]

const groupNames: Readonly<Record<string, string>> = {
  stress: 'Stress',
  disk: 'Disk',
  network: 'Network',
  process: 'Process',
  jvm: 'JVM',
  clock: 'Clock',
  redis: 'Redis',
  kafka: 'Kafka',
  file: 'File',
  vm: 'VM',
  http: 'HTTP',
  user_defined: 'Custom',
}

export const physicalMachineActionGroups = groupBy<HostAction>(actions, (action) => {
  const family = action.split('-', 1)[0]
  return Object.hasOwn(groupNames, family) ? groupNames[family] : startCase(family)
})
