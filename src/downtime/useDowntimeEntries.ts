import { useLiveQuery } from 'dexie-react-hooks'

import { listDowntimeEntries } from './repository'
import type { DowntimeEntry } from './types'

export type DowntimeEntriesState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly entries: readonly DowntimeEntry[] }
  | { readonly status: 'error' }

async function loadEntries(): Promise<DowntimeEntriesState> {
  try {
    return { status: 'ready', entries: await listDowntimeEntries() }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down.
    // Reporting it as a state lets the screen show a calm message instead.
    console.error('Downtime entries could not be loaded', error)
    return { status: 'error' }
  }
}

/**
 * The downtime entries, newest first, kept up to date by itself whenever the stored data changes.
 * It reports `loading` until the first read finishes, so an empty list is never shown too early.
 */
export function useDowntimeEntries(): DowntimeEntriesState {
  return useLiveQuery(loadEntries, []) ?? { status: 'loading' }
}
