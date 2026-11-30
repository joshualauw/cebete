import type { Table } from 'dexie'

import { db } from '@/db/db'

import type { ChipId, ChipList } from './types'
import { chipUses } from './uses'

/** The ids of the chips of a list that at least one entry uses. */
export async function chipsInUse(list: ChipList): Promise<Set<ChipId>> {
  const used = new Set<ChipId>()

  for (const use of chipUses.filter((candidate) => candidate.list === list)) {
    const rows: readonly unknown[] = await db.table(use.table).toArray()

    for (const row of rows) {
      for (const id of use.idsOf(row)) {
        used.add(id)
      }
    }
  }

  return used
}

/** The tables that entries keep their chips in, so a change can lock them with the chips. */
export function chipUseTables(): Table[] {
  return chipUses.map((use) => db.table(use.table))
}
