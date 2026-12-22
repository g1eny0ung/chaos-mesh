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
const prefix = /^(ns|namespace|kind|uid):/i

export interface SearchTerm {
  field: string
  value: string
  start: number
  end: number
}

// Keep the original value offsets so completing one filter never rewrites the other terms.
export function parseSearch(input: string): SearchTerm[] {
  const words = [...input.matchAll(/\S+/g)]
  const terms: SearchTerm[] = []
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const filter = prefix.exec(word[0])
    const start = word.index + (filter?.[0].length ?? 0)
    let end = word.index + word[0].length
    if (filter && start === end) {
      // Accept both "ns:demo" and "ns: demo", without consuming another filter.
      const next = words[i + 1]
      if (!next) end = input.length
      else if (!prefix.test(next[0])) {
        end = next.index + next[0].length
        i++
      }
    }
    const field = filter?.[1].toLowerCase() ?? ''
    terms.push({
      field: field === 'namespace' ? 'ns' : field,
      value: input.slice(start, end).trim().toLowerCase(),
      start,
      end,
    })
  }
  return terms
}

export function filterChoices(values: string[], term: SearchTerm) {
  if (!term.value) return values
  const matches = values.filter((value) => value.toLowerCase().includes(term.value))
  // A fully specified filter should let Enter open a result directly.
  if (matches.some((value) => value.toLowerCase() === term.value)) return []
  return matches
}
