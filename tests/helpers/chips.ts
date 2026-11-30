import { chipLabel } from '@/chips/choices'
import { defaultChips } from '@/chips/defaults'
import type { Chip } from '@/chips/types'
import { db } from '@/db/db'

/** Puts the chips back to the defaults, so one test's renames and hidden chips do not leak. */
export async function resetChips(): Promise<void> {
  await db.chips.clear()
  await db.chips.bulkAdd([...defaultChips()])
}

/** The default emotion chips, in order, as a picker is given them. */
export function defaultEmotionChips(): readonly Chip[] {
  return defaultChips(['emotion'])
}

/** The label a default chip shows, for tests that give a component its names as a lookup. */
export function defaultLabelOf(id: string): string {
  return chipLabel(defaultChips(), id)
}
