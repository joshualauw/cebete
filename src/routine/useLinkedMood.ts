import { useLiveQuery } from 'dexie-react-hooks'

import type { SourceTracker } from '@/mood/source'
import type { MoodEntry } from '@/mood/types'

import { findLinkedMood } from './moodLink'

type Found = { readonly mood: MoodEntry | undefined }

async function load(tracker: SourceTracker, id: number): Promise<Found> {
  try {
    return { mood: await findLinkedMood(tracker, id) }
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down. Without a
    // mood found, the entry is simply treated as having none.
    console.error('The mood of this entry could not be looked up', error)
    return { mood: undefined }
  }
}

/**
 * The mood entry that came from a routine entry, kept up to date by itself. It is undefined
 * while the first read is under way and when there is no mood.
 */
export function useLinkedMood(tracker: SourceTracker, id: number): MoodEntry | undefined {
  return useLiveQuery(() => load(tracker, id), [tracker, id])?.mood
}
