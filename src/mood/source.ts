/** The trackers whose entries a mood entry can come from. */
export const sourceTrackers = ['sleep', 'movement', 'downtime'] as const

export type SourceTracker = (typeof sourceTrackers)[number]

/** The routine entry a mood entry came from: which tracker, and the entry's id in it. */
export type MoodSource = {
  readonly tracker: SourceTracker
  readonly id: number
}

function isSourceTracker(value: unknown): value is SourceTracker {
  return sourceTrackers.some((tracker) => tracker === value)
}

/**
 * Reads a source from anything. A source that is not well formed gives nothing, so a bad one is
 * ignored and never takes the mood entry that holds it down with it.
 */
export function parseMoodSource(value: unknown): MoodSource | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }

  const tracker = 'tracker' in value ? value.tracker : undefined
  const id = 'id' in value ? value.id : undefined

  if (!isSourceTracker(tracker) || typeof id !== 'number' || !Number.isInteger(id)) {
    return undefined
  }

  return { tracker, id }
}
