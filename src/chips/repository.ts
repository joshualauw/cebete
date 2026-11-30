import { db } from '@/db/db'

import type { Chip, ChipId, ChipList } from './types'
import { isChip } from './validation'

/**
 * Lists every chip of one list, archived ones included, in the list's order. A row that cannot be
 * read as a chip is left out so it can never break a list.
 */
export async function listChips(list: ChipList): Promise<Chip[]> {
  const rows: readonly unknown[] = await db.chips.where('list').equals(list).toArray()

  return rows.filter(isChip).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

/**
 * Tells whether every chosen id may be saved on an entry: it must be a chip of this list, and it
 * must not be archived unless the entry already uses it. Call it inside the transaction that saves
 * the entry, so the answer cannot change in between.
 */
export async function areChoosable(
  list: ChipList,
  chosen: readonly ChipId[],
  alreadyUsed: readonly ChipId[],
): Promise<boolean> {
  const rows: readonly unknown[] = await db.chips.bulkGet([...chosen])

  return chosen.every((id, index) => {
    const chip = rows[index]

    return isChip(chip) && chip.list === list && (!chip.hidden || alreadyUsed.includes(id))
  })
}
