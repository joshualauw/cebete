import { db } from '@/db/db'

import { SleepEntryNotFoundError } from './errors'
import type { NewSleepEntry, SleepEntry } from './types'
import { InvalidSleepEntryError, isSleepEntry, overlaps, validateSleepEntry } from './validation'

/** Refuses a sleep that shares time with another entry. The entry being edited is left out of the check. */
async function assertNoOverlap(entry: NewSleepEntry, ignoreId?: number): Promise<void> {
  // Only entries that wake after this one goes to bed can overlap it, which the index finds quickly.
  const rows: readonly unknown[] = await db.sleepEntries
    .where('wakeTime')
    .above(entry.bedTime)
    .toArray()

  const clash = rows
    .filter(isSleepEntry)
    .some((other) => other.id !== ignoreId && overlaps(entry, other))

  if (clash) {
    throw new InvalidSleepEntryError(
      'overlap',
      'This overlaps another sleep entry. Change the times so they do not overlap.',
    )
  }
}

/**
 * Saves a new sleep entry and returns it as stored. The entry is checked first, and nothing is
 * saved if it breaks a rule, including overlapping an entry that is already there.
 */
export async function addSleepEntry(input: NewSleepEntry): Promise<SleepEntry> {
  const entry = validateSleepEntry(input)

  return db.transaction('rw', db.sleepEntries, async () => {
    await assertNoOverlap(entry)

    const id = await db.sleepEntries.add(entry)

    return { ...entry, id }
  })
}

/**
 * Replaces a saved entry with an edited one, keeping its id. The edit is checked first, and
 * nothing is saved if it breaks a rule. An entry that is gone is never recreated. A note that
 * was cleared is removed from the stored entry.
 */
export async function updateSleepEntry(id: number, input: NewSleepEntry): Promise<SleepEntry> {
  const entry = validateSleepEntry(input)

  return db.transaction('rw', db.sleepEntries, async () => {
    if ((await db.sleepEntries.get(id)) === undefined) {
      throw new SleepEntryNotFoundError()
    }

    await assertNoOverlap(entry, id)

    const updated: SleepEntry = { ...entry, id }

    await db.sleepEntries.put(updated)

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
      `${String(count)} saved sleep ${one ? 'entry' : 'entries'} could not be read and ${one ? 'is' : 'are'} not shown`,
    )
  }
}

/**
 * Lists every sleep entry, newest first by wake-up time. A row that cannot be read as an entry,
 * such as a damaged one, is left out of the list so it can never break it. It is not deleted,
 * and it is reported once, not on every refresh.
 */
export async function listSleepEntries(): Promise<SleepEntry[]> {
  const rows: readonly unknown[] = await db.sleepEntries.toArray()
  const entries = rows.filter(isSleepEntry)

  reportUnreadable(rows.length - entries.length)

  return entries.sort((a, b) => b.wakeTime - a.wakeTime || b.id - a.id)
}

/** Deletes one sleep entry. It cannot be undone. Deleting an entry that is gone does nothing. */
export async function deleteSleepEntry(id: number): Promise<void> {
  await db.sleepEntries.delete(id)
}
