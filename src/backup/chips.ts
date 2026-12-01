import type { Chip, ChipList } from '@/chips/types'
import { isChip } from '@/chips/validation'
import { chipUses } from '@/chips/uses'

/**
 * The chips of a backup, plus an archived chip for every id that an entry uses but the chips do not
 * hold, so no entry is left pointing at nothing. Such a chip is labelled with its own id. An id
 * that already belongs to a chip, in whatever list, is never added twice.
 */
export function withMissingChips(tables: Readonly<Record<string, readonly unknown[]>>): Chip[] {
  const chips = (tables.chips ?? []).filter(isChip)
  const known = new Set(chips.map((chip) => chip.id))
  const next = new Map<ChipList, number>()

  for (const chip of chips) {
    next.set(chip.list, Math.max(next.get(chip.list) ?? 0, chip.position + 1))
  }

  const added: Chip[] = []

  for (const { list, table, idsOf } of chipUses) {
    for (const row of tables[table] ?? []) {
      for (const id of idsOf(row)) {
        if (known.has(id)) {
          continue
        }

        const position = next.get(list) ?? 0

        known.add(id)
        next.set(list, position + 1)
        added.push({ id, list, label: id, position, hidden: true })
      }
    }
  }

  return [...chips, ...added]
}
