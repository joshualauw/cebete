import { useLiveQuery } from 'dexie-react-hooks'

import { listChips } from './repository'
import type { Chip, ChipList } from './types'

export type ChipsState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly chips: readonly Chip[] }
  | { readonly status: 'error' }

async function loadChips(list: ChipList): Promise<ChipsState> {
  try {
    return { status: 'ready', chips: await listChips(list) }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down.
    // Reporting it as a state lets the screen show a calm message instead.
    console.error('Chips could not be loaded', error)
    return { status: 'error' }
  }
}

/**
 * The chips of one list, archived ones included, kept up to date by itself whenever the stored data
 * changes. It reports `loading` until the first read finishes.
 */
export function useChips(list: ChipList): ChipsState {
  return useLiveQuery(() => loadChips(list), [list]) ?? { status: 'loading' }
}
