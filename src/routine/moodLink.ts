import { db } from '@/db/db'
import { addMoodEntry, clearMoodSource, deleteMoodEntry, updateMoodEntry } from '@/mood/repository'
import { parseMoodSource, type SourceTracker } from '@/mood/source'
import type { EmotionRating, MoodEntry } from '@/mood/types'
import { isMoodEntry } from '@/mood/validation'

/** What to do with the mood when a routine entry is saved. */
export type MoodAction =
  | { readonly kind: 'none' }
  | { readonly kind: 'create'; readonly emotions: readonly EmotionRating[] }
  | {
      readonly kind: 'update'
      readonly emotions: readonly EmotionRating[]
      /** Whether the mood takes the routine entry's new time and note, or keeps its own. */
      readonly followTimeAndNote: boolean
    }

/** What a saved routine entry must offer for a mood to be made from it. */
type SavedRoutineEntry = {
  readonly id: number
  readonly note?: string
}

/**
 * Every table a routine entry or its mood is in, so both can change in one transaction. The chips
 * are included because saving a movement or downtime entry checks its chips.
 */
function linkedTables(): [
  typeof db.moodEntries,
  typeof db.sleepEntries,
  typeof db.movementEntries,
  typeof db.downtimeEntries,
  typeof db.chips,
] {
  return [db.moodEntries, db.sleepEntries, db.movementEntries, db.downtimeEntries, db.chips]
}

/** The mood entries that came from this routine entry, the earliest first. */
async function findLinkedMoods(tracker: SourceTracker, id: number): Promise<MoodEntry[]> {
  const rows: readonly unknown[] = await db.moodEntries.toArray()

  return rows
    .filter(isMoodEntry)
    .filter((entry) => {
      const source = parseMoodSource(entry.source)

      return source?.tracker === tracker && source.id === id
    })
    .sort((a, b) => a.id - b.id)
}

/**
 * Every mood entry that came from an entry of this tracker, by the id of that entry, found in a
 * single pass. Where an entry has more than one, the earliest is kept.
 */
export async function mapLinkedMoods(tracker: SourceTracker): Promise<Map<number, MoodEntry>> {
  const rows: readonly unknown[] = await db.moodEntries.toArray()
  const byEntry = new Map<number, MoodEntry>()

  for (const mood of rows.filter(isMoodEntry).sort((a, b) => a.id - b.id)) {
    const source = parseMoodSource(mood.source)

    if (source?.tracker === tracker && !byEntry.has(source.id)) {
      byEntry.set(source.id, mood)
    }
  }

  return byEntry
}

/** The mood entry that came from a routine entry, if there is one. */
export async function findLinkedMood(
  tracker: SourceTracker,
  id: number,
): Promise<MoodEntry | undefined> {
  return (await findLinkedMoods(tracker, id))[0]
}

type SaveWithMoodOptions<T extends SavedRoutineEntry> = {
  readonly tracker: SourceTracker
  /** Saves the routine entry, adding or updating, and returns it as stored. */
  readonly save: () => Promise<T>
  /** The moment of a saved routine entry, which becomes the mood's time. */
  readonly momentOf: (entry: T) => number
  readonly mood: MoodAction
}

/**
 * Saves a routine entry together with its mood, in one transaction: if either part is refused or
 * fails, neither is saved. A new mood takes the routine entry's moment and note and points back at
 * it. An update changes the linked mood's emotions, and its time and note only when asked. An
 * update of a mood that is gone is skipped, so a mood the user removed is never brought back.
 */
export async function saveWithMood<T extends SavedRoutineEntry>({
  tracker,
  save,
  momentOf,
  mood,
}: SaveWithMoodOptions<T>): Promise<T> {
  if (mood.kind === 'none') {
    return save()
  }

  return db.transaction('rw', linkedTables(), async () => {
    const saved = await save()

    if (mood.kind === 'create') {
      await addMoodEntry({
        emotions: mood.emotions,
        createdAt: momentOf(saved),
        ...(saved.note === undefined ? {} : { note: saved.note }),
        source: { tracker, id: saved.id },
      })

      return saved
    }

    const linked = await findLinkedMood(tracker, saved.id)

    if (linked !== undefined) {
      const note = mood.followTimeAndNote ? saved.note : linked.note

      await updateMoodEntry(linked.id, {
        emotions: mood.emotions,
        createdAt: mood.followTimeAndNote ? momentOf(saved) : linked.createdAt,
        ...(note === undefined ? {} : { note }),
      })
    }

    return saved
  })
}

type DeleteWithMoodOptions = {
  readonly tracker: SourceTracker
  readonly id: number
  /** Deletes the routine entry itself. */
  readonly remove: (id: number) => Promise<void>
  /** Delete the mood too. Otherwise it stays as an ordinary mood entry, with its source taken off. */
  readonly alsoDeleteMood: boolean
}

/**
 * Deletes a routine entry, and in the same transaction either deletes its mood or takes the
 * source off it. If anything fails, nothing changes.
 */
export function deleteWithMood({
  tracker,
  id,
  remove,
  alsoDeleteMood,
}: DeleteWithMoodOptions): Promise<void> {
  return db.transaction('rw', linkedTables(), async () => {
    for (const mood of await findLinkedMoods(tracker, id)) {
      if (alsoDeleteMood) {
        await deleteMoodEntry(mood.id)
      } else {
        await clearMoodSource(mood.id)
      }
    }

    await remove(id)
  })
}
