import { useLiveQuery } from 'dexie-react-hooks'

import { listMovementEntries } from './repository'
import type { MovementEntry } from './types'

export type MovementEntriesState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly entries: readonly MovementEntry[] }
  | { readonly status: 'error' }

async function loadEntries(): Promise<MovementEntriesState> {
  try {
    return { status: 'ready', entries: await listMovementEntries() }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down.
    // Reporting it as a state lets the screen show a calm message instead.
    console.error('Movement entries could not be loaded', error)
    return { status: 'error' }
  }
}

/**
 * The movement entries, newest first, kept up to date by itself whenever the stored data changes.
 * It reports `loading` until the first read finishes, so an empty list is never shown too early.
 */
export function useMovementEntries(): MovementEntriesState {
  return useLiveQuery(loadEntries, []) ?? { status: 'loading' }
}
