import { useLiveQuery } from 'dexie-react-hooks'

import type { MoodSource } from '@/mood/source'

import { describeSource, sourceLabel } from './sources'

export type SourceDescriptionState =
  | { readonly status: 'loading' }
  | { readonly status: 'found'; readonly label: string; readonly description: string }
  | { readonly status: 'missing' }

type Described = { readonly description: string | undefined }

async function load(source: MoodSource): Promise<Described> {
  try {
    return { description: await describeSource(source) }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down. A source that
    // cannot be read is treated as missing, so the mood entry simply shows without the line.
    console.error('The entry a mood came from could not be read', error)
    return { description: undefined }
  }
}

/**
 * The routine entry a mood entry came from, kept up to date by itself: it follows the entry when
 * it is changed or deleted. It reports `loading` until the first read finishes, so the line never
 * flashes in and out.
 */
export function useSourceDescription(source: MoodSource): SourceDescriptionState {
  const described = useLiveQuery(() => load(source), [source.tracker, source.id])

  if (described === undefined) {
    return { status: 'loading' }
  }

  return described.description === undefined
    ? { status: 'missing' }
    : { status: 'found', label: sourceLabel(source.tracker), description: described.description }
}
