import type { Chip } from '@/chips/types'
import { useChips } from '@/chips/useChips'
import { useMoodEntries } from '@/mood/useMoodEntries'
import type { MoodEntry } from '@/mood/types'
import { useThoughtRecords } from '@/thoughts/useThoughtRecords'
import type { ThoughtRecord } from '@/thoughts/types'

export type SummaryDataState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready'
      readonly entries: readonly MoodEntry[]
      readonly records: readonly ThoughtRecord[]
      /** The emotion chips, archived ones included, in the master's order. */
      readonly emotions: readonly Chip[]
    }
  | { readonly status: 'error' }

/**
 * The mood entries, thought records and emotion chips a summary is made from, kept up to date by
 * itself whenever the stored data changes. It is `loading` until all have been read, so nothing is
 * shown too early, and `error` if any cannot be read.
 */
export function useSummaryData(): SummaryDataState {
  const moods = useMoodEntries()
  const thoughts = useThoughtRecords()
  const emotions = useChips('emotion')

  if (moods.status === 'error' || thoughts.status === 'error' || emotions.status === 'error') {
    return { status: 'error' }
  }

  if (
    moods.status === 'loading' ||
    thoughts.status === 'loading' ||
    emotions.status === 'loading'
  ) {
    return { status: 'loading' }
  }

  return {
    status: 'ready',
    entries: moods.entries,
    records: thoughts.records,
    emotions: emotions.chips,
  }
}
