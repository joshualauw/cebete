import { useLiveQuery } from 'dexie-react-hooks'

import { listSleepEntries } from './repository'
import type { SleepEntry } from './types'

export type SleepEntriesState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly entries: readonly SleepEntry[] }
  | { readonly status: 'error' }

async function loadEntries(): Promise<SleepEntriesState> {
  try {
    return { status: 'ready', entries: await listSleepEntries() }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down.
    // Reporting it as a state lets the screen show a calm message instead.
    console.error('Sleep entries could not be loaded', error)
    return { status: 'error' }
  }
}

/**
 * The sleep entries, newest first, kept up to date by itself whenever the stored data changes.
 * It reports `loading` until the first read finishes, so an empty list is never shown too early.
 */
export function useSleepEntries(): SleepEntriesState {
  return useLiveQuery(loadEntries, []) ?? { status: 'loading' }
}
