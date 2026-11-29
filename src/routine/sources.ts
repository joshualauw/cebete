import { db } from '@/db/db'
import { activityLabel } from '@/downtime/activities'
import { formatMinutes } from '@/downtime/format'
import { isDowntimeEntry } from '@/downtime/validation'
import type { MoodSource, SourceTracker } from '@/mood/source'
import { joinExerciseLabels } from '@/movement/format'
import { isMovementEntry } from '@/movement/validation'
import { paths } from '@/navigation/paths'
import { formatDuration, timeAsleep } from '@/sleep/duration'
import { isSleepEntry } from '@/sleep/validation'

/** What a tracker adds so a mood entry can point at one of its entries. */
type RoutineSource = {
  /** The tracker's name as shown to the user. */
  readonly label: string
  /** The address of the tracker's screen. */
  readonly path: string
  /** An entry found by its id, in a few words, or nothing when it is gone or cannot be read. */
  readonly describe: (id: number) => Promise<string | undefined>
}

/**
 * The trackers a mood entry can come from. Naming them here keeps the mood module free of any
 * one tracker: a new tracker joins by adding itself to this list.
 */
const sources: Readonly<Record<SourceTracker, RoutineSource>> = {
  sleep: {
    label: 'Sleep',
    path: paths.sleep,
    describe: async (id) => {
      const row: unknown = await db.sleepEntries.get(id)

      return isSleepEntry(row) ? formatDuration(timeAsleep(row.bedTime, row.wakeTime)) : undefined
    },
  },
  movement: {
    label: 'Movement',
    path: paths.movement,
    describe: async (id) => {
      const row: unknown = await db.movementEntries.get(id)

      return isMovementEntry(row) ? joinExerciseLabels(row.exercises) : undefined
    },
  },
  downtime: {
    label: 'Downtime',
    path: paths.downtime,
    describe: async (id) => {
      const row: unknown = await db.downtimeEntries.get(id)

      return isDowntimeEntry(row)
        ? `${activityLabel(row.activity)}, ${formatMinutes(row.minutes)}`
        : undefined
    },
  },
}

/** The name of a tracker as shown to the user, for example "Downtime". */
export function sourceLabel(tracker: SourceTracker): string {
  return sources[tracker].label
}

/** The address of a tracker's screen, where a mood entry's source can be found. */
export function sourcePath(tracker: SourceTracker): string {
  return sources[tracker].path
}

/**
 * The entry a mood entry came from, in a few words ("Gaming, 45 min"), or nothing when that
 * entry is gone or cannot be read.
 */
export function describeSource(source: MoodSource): Promise<string | undefined> {
  return sources[source.tracker].describe(source.id)
}
