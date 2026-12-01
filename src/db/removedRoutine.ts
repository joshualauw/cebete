/**
 * What the Routine feature left in stored data. Version 11 of the database removes it, and a
 * backup made before that is cleaned the same way when it is restored.
 */

/** The tables that held routine entries. Old backups may still list them, with or without rows. */
export const removedTables: readonly string[] = [
  'sleepEntries',
  'movementEntries',
  'downtimeEntries',
]

/** The chip lists that fed the routine forms. */
export const removedChipLists: readonly string[] = ['exercise', 'activity']

/** Whether a stored chip belongs to a list that no longer exists. */
export function isRemovedChip(row: unknown): boolean {
  return (
    typeof row === 'object' &&
    row !== null &&
    'list' in row &&
    typeof row.list === 'string' &&
    removedChipLists.includes(row.list)
  )
}

/**
 * A stored mood entry without the link to a routine entry. Anything that is not an entry with
 * such a link is returned as it is, and this never throws: it runs while the database opens.
 */
export function withoutMoodSource(row: unknown): unknown {
  if (typeof row !== 'object' || row === null || !('source' in row)) {
    return row
  }

  return Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'source'))
}
