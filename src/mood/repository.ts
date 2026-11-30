import { areChoosable } from '@/chips/repository'
import type { ChipId } from '@/chips/types'
import { db } from '@/db/db'

import { MoodEntryNotFoundError } from './errors'
import { parseMoodSource } from './source'
import type { EmotionRating, MoodEntry, MoodEntryChanges, NewMoodEntryInput } from './types'
import {
  InvalidMoodEntryError,
  isMoodEntry,
  validateMoodEntryChanges,
  validateNewMoodEntry,
  validateRecordedTime,
} from './validation'

/**
 * Refuses emotions that may not be saved: each must be an emotion chip, and not archived unless
 * the entry already uses it. Call it inside the transaction that saves the entry.
 */
async function assertEmotionsChoosable(
  ratings: readonly EmotionRating[],
  alreadyUsed: readonly ChipId[],
): Promise<void> {
  const chosen = ratings.map(({ emotion }) => emotion)

  if (!(await areChoosable('emotion', chosen, alreadyUsed))) {
    throw new InvalidMoodEntryError('emotions', 'Choose emotions from the list.')
  }
}

/**
 * Saves a new mood entry and returns it as stored. The entry is checked first, and nothing is
 * saved if it breaks a rule. It is stamped with the moment it is saved, unless the caller gives
 * the time the feeling happened, which must be a real moment that is not in the future.
 */
export async function addMoodEntry(input: NewMoodEntryInput): Promise<MoodEntry> {
  const entry = validateNewMoodEntry(input)
  const createdAt =
    input.createdAt === undefined ? Date.now() : validateRecordedTime(input.createdAt)

  return db.transaction('rw', db.moodEntries, db.chips, async () => {
    await assertEmotionsChoosable(entry.emotions, [])

    const id = await db.moodEntries.add({ ...entry, createdAt })

    return { ...entry, id, createdAt }
  })
}

/**
 * Replaces a saved entry with an edited one, keeping its id. The edit is checked first, and
 * nothing is saved if it breaks a rule. An entry that is gone is never recreated. A note that
 * was cleared is removed from the stored entry. The entry keeps the source it already had: an
 * edit never gives or removes one.
 */
export async function updateMoodEntry(id: number, changes: MoodEntryChanges): Promise<MoodEntry> {
  const { emotions, note, createdAt } = validateMoodEntryChanges(changes)

  return db.transaction('rw', db.moodEntries, db.chips, async () => {
    const existing = await db.moodEntries.get(id)

    if (existing === undefined) {
      throw new MoodEntryNotFoundError()
    }

    // An emotion archived since the entry was saved stays allowed on an entry that holds it.
    await assertEmotionsChoosable(
      emotions,
      isMoodEntry(existing) ? existing.emotions.map((rating) => rating.emotion) : [],
    )

    const source = parseMoodSource(existing.source)
    const updated: MoodEntry = {
      id,
      emotions,
      createdAt,
      ...(note === undefined ? {} : { note }),
      ...(source ? { source } : {}),
    }

    await db.moodEntries.put(updated)

    return updated
  })
}

/** How many unreadable rows were last reported, so the same problem is not repeated on every refresh. */
let lastReportedUnreadable = 0

function reportUnreadable(count: number): void {
  if (count === lastReportedUnreadable) {
    return
  }

  lastReportedUnreadable = count

  if (count > 0) {
    const one = count === 1
    console.warn(
      `${String(count)} saved mood ${one ? 'entry' : 'entries'} could not be read and ${one ? 'is' : 'are'} not shown`,
    )
  }
}

/** The entry without any source. */
function withoutSource(entry: MoodEntry): MoodEntry {
  return {
    id: entry.id,
    createdAt: entry.createdAt,
    emotions: entry.emotions,
    ...(entry.note === undefined ? {} : { note: entry.note }),
  }
}

/** The entry with its source made clean: a source that is not well formed is left off. */
function withCleanSource(entry: MoodEntry): MoodEntry {
  if (entry.source === undefined) {
    return entry
  }

  const source = parseMoodSource(entry.source)

  return source ? { ...entry, source } : withoutSource(entry)
}

/**
 * Takes the source off a mood entry, so it stays as an ordinary entry. Everything else about it
 * is kept. Doing this to an entry that is gone does nothing.
 */
export async function clearMoodSource(id: number): Promise<void> {
  await db.transaction('rw', db.moodEntries, async () => {
    const existing = await db.moodEntries.get(id)

    if (existing !== undefined) {
      await db.moodEntries.put(withoutSource(existing))
    }
  })
}

/**
 * Lists every mood entry, newest first. Entries saved in the same instant keep save order.
 * A row that cannot be read as an entry, such as a damaged one, is left out of the list so it
 * can never break it. It is not deleted, and it is reported once, not on every refresh. A
 * source that is not well formed is ignored and never hides the entry.
 */
export async function listMoodEntries(): Promise<MoodEntry[]> {
  const rows: readonly unknown[] = await db.moodEntries.toArray()
  const entries = rows.filter(isMoodEntry).map(withCleanSource)

  reportUnreadable(rows.length - entries.length)

  return entries.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
}

/** Deletes one mood entry. It cannot be undone. Deleting an entry that is gone does nothing. */
export async function deleteMoodEntry(id: number): Promise<void> {
  await db.moodEntries.delete(id)
}
