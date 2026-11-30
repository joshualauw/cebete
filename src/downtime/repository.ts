import { areChoosable } from '@/chips/repository'
import { db } from '@/db/db'

import { DowntimeEntryNotFoundError } from './errors'
import type { DowntimeEntry, NewDowntimeEntry } from './types'
import { InvalidDowntimeEntryError, isDowntimeEntry, validateDowntimeEntry } from './validation'

/** Saves a new downtime entry and returns it as stored. Nothing is saved if it breaks a rule. */
export async function addDowntimeEntry(input: NewDowntimeEntry): Promise<DowntimeEntry> {
  const entry = validateDowntimeEntry(input)

  return db.transaction('rw', db.downtimeEntries, db.chips, async () => {
    if (!(await areChoosable('activity', [entry.activity], []))) {
      throw new InvalidDowntimeEntryError('activity', 'Choose an activity from the list.')
    }

    const id = await db.downtimeEntries.add(entry)

    return { ...entry, id }
  })
}

/**
 * Replaces a saved entry with an edited one, keeping its id. The edit is checked first, and
 * nothing is saved if it breaks a rule. An entry that is gone is never recreated. A note that
 * was cleared is removed from the stored entry. An activity that has since been archived stays
 * allowed on an entry that already uses it.
 */
export async function updateDowntimeEntry(
  id: number,
  input: NewDowntimeEntry,
): Promise<DowntimeEntry> {
  const entry = validateDowntimeEntry(input)

  return db.transaction('rw', db.downtimeEntries, db.chips, async () => {
    const existing: unknown = await db.downtimeEntries.get(id)

    if (existing === undefined) {
      throw new DowntimeEntryNotFoundError()
    }

    const alreadyUsed = isDowntimeEntry(existing) ? [existing.activity] : []

    if (!(await areChoosable('activity', [entry.activity], alreadyUsed))) {
      throw new InvalidDowntimeEntryError('activity', 'Choose an activity from the list.')
    }

    const updated: DowntimeEntry = { ...entry, id }

    await db.downtimeEntries.put(updated)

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
      `${String(count)} saved downtime ${one ? 'entry' : 'entries'} could not be read and ${one ? 'is' : 'are'} not shown`,
    )
  }
}

/**
 * Lists every downtime entry, newest first. A row that cannot be read as an entry, such as a
 * damaged one, is left out of the list so it can never break it. It is not deleted, and it is
 * reported once, not on every refresh.
 */
export async function listDowntimeEntries(): Promise<DowntimeEntry[]> {
  const rows: readonly unknown[] = await db.downtimeEntries.toArray()
  const entries = rows.filter(isDowntimeEntry)

  reportUnreadable(rows.length - entries.length)

  return entries.sort((a, b) => b.doneAt - a.doneAt || b.id - a.id)
}

/** Deletes one downtime entry. It cannot be undone. Deleting an entry that is gone does nothing. */
export async function deleteDowntimeEntry(id: number): Promise<void> {
  await db.downtimeEntries.delete(id)
}
