import type { ChipId, ChipList } from './types'

/** Where entries name a chip of a list: the table, and the chip ids one row of it names. */
export type ChipUse = {
  readonly list: ChipList
  readonly table: string
  readonly idsOf: (row: unknown) => readonly ChipId[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function namesIn(value: unknown): ChipId[] {
  if (typeof value === 'string') {
    return [value]
  }

  if (!Array.isArray(value)) {
    return []
  }

  const items: readonly unknown[] = value

  return items.filter((item): item is string => typeof item === 'string')
}

/** The emotion names in a list of ratings, each rating being an object with an `emotion`. */
function emotionsIn(value: unknown): ChipId[] {
  if (!Array.isArray(value)) {
    return []
  }

  const ratings: readonly unknown[] = value

  return ratings.flatMap((rating) => (isRecord(rating) ? namesIn(rating.emotion) : []))
}

/**
 * Every place entries use chips. A row counts as using a chip as soon as it names it, even when
 * the row is damaged in some other way, so a chip that a recoverable row points at is never
 * treated as unused. A thought record names emotions twice: its own, and the ones re-rated in its
 * challenge.
 */
export const chipUses: readonly ChipUse[] = [
  {
    list: 'exercise',
    table: 'movementEntries',
    idsOf: (row) => (isRecord(row) ? namesIn(row.exercises) : []),
  },
  {
    list: 'activity',
    table: 'downtimeEntries',
    idsOf: (row) => (isRecord(row) ? namesIn(row.activity) : []),
  },
  {
    list: 'emotion',
    table: 'moodEntries',
    idsOf: (row) => (isRecord(row) ? emotionsIn(row.emotions) : []),
  },
  {
    list: 'emotion',
    table: 'thoughtRecords',
    idsOf: (row) =>
      isRecord(row)
        ? [
            ...emotionsIn(row.emotions),
            ...(isRecord(row.challenge) ? emotionsIn(row.challenge.emotions) : []),
          ]
        : [],
  },
]
