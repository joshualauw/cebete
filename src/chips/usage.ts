import type { Table } from 'dexie'

import { db } from '@/db/db'

import type { ChipId } from './types'
import { chipUses } from './uses'

/** The ids of the chips that at least one entry uses. */
export async function chipsInUse(): Promise<Set<ChipId>> {
  const used = new Set<ChipId>()

  for (const use of chipUses) {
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
