import type { ChipId } from '@/chips/types'
import type { MoodEntry } from '@/mood/types'
import type { ThoughtRecord } from '@/thoughts/types'

import { rangeStart } from './range'

/** How many emotions the summary lists. */
export const TOP_EMOTIONS = 5

export type EmotionCount = {
  /** The id of the emotion chip. */
  readonly emotion: ChipId
  readonly count: number
}

export type Summary = {
  readonly moodEntries: number
  readonly thoughtRecords: number
  /** The most frequent emotions, most frequent first, at most TOP_EMOTIONS. */
  readonly topEmotions: readonly EmotionCount[]
}

type SummaryInput = {
  readonly entries: readonly MoodEntry[]
  readonly records: readonly ThoughtRecord[]
  readonly days: number
  readonly now: number
  /** The emotion chips' ids in the master's order, which settles ties between equal counts. */
  readonly order: readonly ChipId[]
}

/**
 * Counts what happened in the last `days` days. Mood entries and thought records are placed by
 * the time they happened. Every emotion in an entry or a record counts once, so a record with
 * three feelings adds to three emotions, whether or not the emotion is archived. Ties keep the
 * master's order of the emotions, so the order never jumps around.
 */
export function summarize({ entries, records, days, now, order }: SummaryInput): Summary {
  const start = rangeStart(now, days)
  const recent = entries.filter((entry) => entry.createdAt >= start)
  const recentRecords = records.filter((record) => record.createdAt >= start)
  const named = [...recent, ...recentRecords].flatMap((item) =>
    item.emotions.map(({ emotion }) => emotion),
  )

  const counts = new Map<ChipId, number>()

  for (const name of named) {
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }

  // An emotion the master does not list, which should not happen, goes after those it does.
  const place = (emotion: ChipId): number => {
    const at = order.indexOf(emotion)

    return at === -1 ? order.length : at
  }

  const topEmotions = [...counts]
    .map(([emotion, count]): EmotionCount => ({ emotion, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        place(a.emotion) - place(b.emotion) ||
        a.emotion.localeCompare(b.emotion),
    )
    .slice(0, TOP_EMOTIONS)

  return { moodEntries: recent.length, thoughtRecords: recentRecords.length, topEmotions }
}
