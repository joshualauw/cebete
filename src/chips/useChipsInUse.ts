import { useLiveQuery } from 'dexie-react-hooks'

import type { ChipId, ChipList } from './types'
import { chipsInUse } from './usage'

export type ChipsInUseState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly used: ReadonlySet<ChipId> }
  | { readonly status: 'error' }

async function loadUsage(list: ChipList): Promise<ChipsInUseState> {
  try {
    return { status: 'ready', used: await chipsInUse(list) }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down. Without an
    // answer no chip is treated as unused, so nothing can be offered for deletion by mistake.
    console.error('Chip use could not be checked', error)
    return { status: 'error' }
  }
}

/**
 * Which chips of a list entries use, kept up to date by itself as entries change. It reports
 * `loading` until the first read finishes.
 */
export function useChipsInUse(list: ChipList): ChipsInUseState {
  return useLiveQuery(() => loadUsage(list), [list]) ?? { status: 'loading' }
}
