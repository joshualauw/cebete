import { db } from '@/db/db'

import { MovementEntryNotFoundError } from './errors'
import type { MovementEntry, NewMovementEntry } from './types'
import { isMovementEntry, validateMovementEntry } from './validation'

/** Saves a new movement entry and returns it as stored. Nothing is saved if it breaks a rule. */
export async function addMovementEntry(input: NewMovementEntry): Promise<MovementEntry> {
  const entry = validateMovementEntry(input)
  const id = await db.movementEntries.add(entry)

  return { ...entry, id }
}

/**
 * Replaces a saved entry with an edited one, keeping its id. The edit is checked first, and
 * nothing is saved if it breaks a rule. An entry that is gone is never recreated. A note that
 * was cleared is removed from the stored entry.
 */
export async function updateMovementEntry(
  id: number,
  input: NewMovementEntry,
): Promise<MovementEntry> {
  const entry = validateMovementEntry(input)

  return db.transaction('rw', db.movementEntries, async () => {
    if ((await db.movementEntries.get(id)) === undefined) {
      throw new MovementEntryNotFoundError()
    }

    const updated: MovementEntry = { ...entry, id }

    await db.movementEntries.put(updated)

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
      `${String(count)} saved movement ${one ? 'entry' : 'entries'} could not be read and ${one ? 'is' : 'are'} not shown`,
    )
  }
}

/**
 * Lists every movement entry, newest first. A row that cannot be read as an entry, such as a
 * damaged one, is left out of the list so it can never break it. It is not deleted, and it is
 * reported once, not on every refresh.
 */
export async function listMovementEntries(): Promise<MovementEntry[]> {
  const rows: readonly unknown[] = await db.movementEntries.toArray()
  const entries = rows.filter(isMovementEntry)

  reportUnreadable(rows.length - entries.length)

  return entries.sort((a, b) => b.movedAt - a.movedAt || b.id - a.id)
}

/** Deletes one movement entry. It cannot be undone. Deleting an entry that is gone does nothing. */
export async function deleteMovementEntry(id: number): Promise<void> {
  await db.movementEntries.delete(id)
}
