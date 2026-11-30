import { db } from '@/db/db'

import { listChips } from './repository'
import { ChipNotFoundError, checkLabel, InvalidChipError, MAX_CHIPS_PER_LIST } from './rules'
import type { Chip, ChipId, ChipList } from './types'
import { chipsInUse, chipUseTables } from './usage'
import { isChip } from './validation'

export type MoveDirection = 'up' | 'down'

async function findChip(id: ChipId): Promise<Chip> {
  const row: unknown = await db.chips.get(id)

  if (!isChip(row)) {
    throw new ChipNotFoundError()
  }

  return row
}

/**
 * Adds a chip at the end of a list. Every change below runs in one transaction that reads the
 * list again first, so it never works from a list that has changed in the meantime.
 */
export async function addChip(list: ChipList, label: string): Promise<Chip> {
  return db.transaction('rw', db.chips, async () => {
    const chips = await listChips(list)

    if (chips.length >= MAX_CHIPS_PER_LIST) {
      throw new InvalidChipError(
        'list',
        `A list can hold at most ${String(MAX_CHIPS_PER_LIST)} chips, archived ones included.`,
      )
    }

    const checked = checkLabel(label, chips)
    const position = chips.reduce((last, chip) => Math.max(last, chip.position), -1) + 1
    const chip: Chip = { id: crypto.randomUUID(), list, label: checked, position, hidden: false }

    await db.chips.add(chip)

    return chip
  })
}

/** Gives a chip a new name. Entries keep pointing at the same chip, so they show the new name. */
export async function renameChip(id: ChipId, label: string): Promise<void> {
  await db.transaction('rw', db.chips, async () => {
    const chip = await findChip(id)
    const others = (await listChips(chip.list)).filter((other) => other.id !== id)

    await db.chips.put({ ...chip, label: checkLabel(label, others) })
  })
}

/**
 * Moves a chip one place up or down among the active chips, by swapping places with its
 * neighbour. Archived chips keep their own places. Moving past the end, or moving an archived
 * chip, does nothing.
 */
export async function moveChip(id: ChipId, direction: MoveDirection): Promise<void> {
  await db.transaction('rw', db.chips, async () => {
    const chip = await findChip(id)
    const ordered = await listChips(chip.list)
    const active = ordered.filter((other) => !other.hidden)
    const at = active.findIndex((other) => other.id === id)
    const neighbour = active[direction === 'up' ? at - 1 : at + 1]

    if (at < 0 || neighbour === undefined) {
      return
    }

    const from = ordered.findIndex((other) => other.id === id)
    const to = ordered.findIndex((other) => other.id === neighbour.id)
    const swapped = ordered.map((other, index) => {
      if (index === from) {
        return neighbour
      }

      return index === to ? chip : other
    })

    // Positions are rewritten as 0, 1, 2 and so on, so the order holds even if two chips ever
    // shared a position.
    await db.chips.bulkPut(swapped.map((other, position) => ({ ...other, position })))
  })
}

/**
 * Archives a chip or unarchives it. An archived chip is no longer offered, but entries that use
 * it keep showing it. The last active chip in a list cannot be archived, so a form always has
 * something to choose.
 */
export async function setChipArchived(id: ChipId, archived: boolean): Promise<void> {
  await db.transaction('rw', db.chips, async () => {
    const chip = await findChip(id)

    if (archived && !chip.hidden) {
      const stillActive = (await listChips(chip.list)).filter(
        (other) => other.id !== id && !other.hidden,
      )

      if (stillActive.length === 0) {
        throw new InvalidChipError(
          'chip',
          'Keep at least one chip active, so there is always something to choose.',
        )
      }
    }

    await db.chips.put({ ...chip, hidden: archived })
  })
}

/**
 * Deletes a chip for good. Only an archived chip that no entry uses can go, so history never
 * points at nothing. The check and the delete run in one transaction that also covers the entry
 * tables, so an entry saved in another tab cannot slip in between. Deleting frees the name and a
 * place in the list's limit.
 */
export async function deleteChip(id: ChipId): Promise<void> {
  await db.transaction('rw', [db.chips, ...chipUseTables()], async () => {
    const chip = await findChip(id)

    if (!chip.hidden) {
      throw new InvalidChipError('chip', 'Archive the chip before deleting it.')
    }

    if ((await chipsInUse(chip.list)).has(id)) {
      throw new InvalidChipError('chip', 'An entry uses this chip, so it cannot be deleted.')
    }

    await db.chips.delete(id)
  })
}
