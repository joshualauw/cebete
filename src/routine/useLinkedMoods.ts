import { useLiveQuery } from 'dexie-react-hooks'

import type { SourceTracker } from '@/mood/source'
import type { MoodEntry } from '@/mood/types'

import { mapLinkedMoods } from './moodLink'

const none: ReadonlyMap<number, MoodEntry> = new Map()

async function load(tracker: SourceTracker): Promise<ReadonlyMap<number, MoodEntry>> {
  try {
    return await mapLinkedMoods(tracker)
  } catch (error) {
    // The live-query hook throws on failure, which would take the whole app down. With no moods
    // found, the cards simply show no mood line.
    console.error('The moods of these entries could not be looked up', error)
    return none
  }
}

/**
 * The mood entry of each entry of a tracker, by the entry's id, kept up to date by itself. One
 * query serves a whole list, so a card never needs one of its own. It is empty while the first
 * read is under way.
 */
export function useLinkedMoods(tracker: SourceTracker): ReadonlyMap<number, MoodEntry> {
  return useLiveQuery(() => load(tracker), [tracker]) ?? none
}
