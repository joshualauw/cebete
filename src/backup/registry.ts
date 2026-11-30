import { defaultChips } from '@/chips/defaults'
import { isChip } from '@/chips/validation'
import { isCopingItem } from '@/coping/validation'
import { isDowntimeEntry } from '@/downtime/validation'
import { convertLegacyEntry } from '@/mood/migration'
import { isMoodEntry } from '@/mood/validation'
import { isMovementEntry } from '@/movement/validation'
import { isSleepEntry } from '@/sleep/validation'
import { isThoughtRecord } from '@/thoughts/validation'

/** How one stored table takes part in a backup. */
export type BackupTable = {
  /** The data version in which this table first existed. Older backups hold none of it. */
  readonly since: number
  /** What the rows are called, for messages such as "3 mood entries". */
  readonly label: { readonly one: string; readonly other: string }
  /** Brings rows written by an older data version up to date, as they come out of a backup. */
  readonly upgrade: (rows: readonly unknown[], fromVersion: number) => readonly unknown[]
  /** Whether a row is a complete, valid row in the current layout. */
  readonly isValidRow: (row: unknown) => boolean
  /**
   * True for a table the user does not think of as entries. Its rows are saved and restored, but
   * left out of the counts in messages such as "3 mood entries".
   */
  readonly uncounted?: boolean
}

/**
 * Every table that is backed up, by its database name. A table that is not listed here is not
 * in the backup, so a test checks this list against the database: a future module that adds a
 * table cannot forget to join the backup.
 */
/** The tables, out of the given names, that are not part of the backup. It should be empty. */
export function unregisteredTables(tableNames: readonly string[]): string[] {
  return tableNames.filter((name) => !(name in backupTables))
}

export const backupTables: Readonly<Record<string, BackupTable>> = {
  moodEntries: {
    since: 2,
    label: { one: 'mood entry', other: 'mood entries' },
    // Before version 3, an entry held one emotion rated 0 to 100.
    upgrade: (rows, fromVersion) =>
      fromVersion < 3 ? rows.map((row) => convertLegacyEntry(row)) : rows,
    isValidRow: isMoodEntry,
  },
  thoughtRecords: {
    since: 4,
    label: { one: 'thought record', other: 'thought records' },
    upgrade: (rows) => rows,
    isValidRow: isThoughtRecord,
  },
  copingItems: {
    since: 5,
    label: { one: 'coping item', other: 'coping items' },
    upgrade: (rows) => rows,
    isValidRow: isCopingItem,
  },
  sleepEntries: {
    since: 6,
    label: { one: 'sleep entry', other: 'sleep entries' },
    upgrade: (rows) => rows,
    isValidRow: isSleepEntry,
  },
  movementEntries: {
    since: 7,
    label: { one: 'movement entry', other: 'movement entries' },
    upgrade: (rows) => rows,
    isValidRow: isMovementEntry,
  },
  downtimeEntries: {
    since: 8,
    label: { one: 'downtime entry', other: 'downtime entries' },
    upgrade: (rows) => rows,
    isValidRow: isDowntimeEntry,
  },
  chips: {
    since: 9,
    label: { one: 'chip', other: 'chips' },
    // A backup made before chips existed holds none, so it restores with the default lists. One
    // made before emotions became chips holds the other lists, and gets the default emotions added.
    upgrade: (rows, fromVersion) => {
      if (fromVersion < 9) {
        return defaultChips()
      }

      if (fromVersion < 10) {
        const held = new Set(rows.flatMap((row) => (isChip(row) ? [row.id] : [])))

        return [...rows, ...defaultChips(['emotion']).filter((chip) => !held.has(chip.id))]
      }

      return rows
    },
    isValidRow: isChip,
    uncounted: true,
  },
}
