import Dexie, { type EntityTable, type Transaction } from 'dexie'

import { defaultChips } from '@/chips/defaults'
import type { Chip } from '@/chips/types'
import { starterItems } from '@/coping/starters'
import type { CopingItem } from '@/coping/types'
import type { DowntimeEntry } from '@/downtime/types'
import { convertLegacyEntry } from '@/mood/migration'
import type { MoodEntry } from '@/mood/types'
import type { MovementEntry } from '@/movement/types'
import type { SleepEntry } from '@/sleep/types'
import type { ThoughtRecord } from '@/thoughts/types'

export const DB_NAME = 'cebete'

/**
 * Current schema version. Feature modules add their tables by raising this number and
 * declaring a new version, so existing data is migrated instead of lost. Old versions stay
 * declared below, because a device may still hold a database created by one of them.
 */
export const SCHEMA_VERSION = 10

const MOOD_ENTRIES = 'moodEntries'
const THOUGHT_RECORDS = 'thoughtRecords'
const COPING_ITEMS = 'copingItems'
const SLEEP_ENTRIES = 'sleepEntries'
const MOVEMENT_ENTRIES = 'movementEntries'
const DOWNTIME_ENTRIES = 'downtimeEntries'
const CHIPS = 'chips'

/** Moves entries saved in the old single-emotion layout to the new one. */
async function upgradeMoodEntries(transaction: Transaction): Promise<void> {
  await transaction
    .table(MOOD_ENTRIES)
    .toCollection()
    .modify((row: unknown, context: { value: unknown }) => {
      const converted = convertLegacyEntry(row)

      // Rows that need no change are not written again.
      if (converted !== row) {
        context.value = converted
      }
    })
}

export class CebeteDb extends Dexie {
  /** Mood entries, listed by the time they were recorded. */
  declare moodEntries: EntityTable<MoodEntry, 'id'>
  /** Thought records, listed by the time they happened. */
  declare thoughtRecords: EntityTable<ThoughtRecord, 'id'>
  /** Coping items, kept in the order they were added. */
  declare copingItems: EntityTable<CopingItem, 'id'>
  /** Sleep entries, listed by the time the user woke up. */
  declare sleepEntries: EntityTable<SleepEntry, 'id'>
  /** Movement entries, listed by the time the user moved. */
  declare movementEntries: EntityTable<MovementEntry, 'id'>
  /** Downtime entries, listed by the time the user did them. */
  declare downtimeEntries: EntityTable<DowntimeEntry, 'id'>
  /** The choices the user picks from in the trackers, by list. */
  declare chips: EntityTable<Chip, 'id'>

  constructor(name: string = DB_NAME) {
    super(name)

    // Version 1: the empty starting point, before any feature stored data.
    this.version(1).stores({})
    // Version 2: adds the mood entries table, one emotion with a 0 to 100 intensity each.
    this.version(2).stores({ [MOOD_ENTRIES]: '++id, createdAt' })
    // Version 3: entries hold one to three emotions, each rated 0 to 10. The table's indexes
    // are unchanged, and entries saved before are converted when the app first opens.
    this.version(3)
      .stores({ [MOOD_ENTRIES]: '++id, createdAt' })
      .upgrade(upgradeMoodEntries)
    // Version 4: adds the thought records table.
    this.version(4).stores({
      [MOOD_ENTRIES]: '++id, createdAt',
      [THOUGHT_RECORDS]: '++id, createdAt',
    })
    // Version 5: adds the coping items table. Items keep the order they were added, so the id is
    // all the order they need.
    this.version(5).stores({
      [MOOD_ENTRIES]: '++id, createdAt',
      [THOUGHT_RECORDS]: '++id, createdAt',
      [COPING_ITEMS]: '++id',
    })
    // Version 6: adds the sleep entries table, listed by the time the user woke up.
    this.version(6).stores({
      [MOOD_ENTRIES]: '++id, createdAt',
      [THOUGHT_RECORDS]: '++id, createdAt',
      [COPING_ITEMS]: '++id',
      [SLEEP_ENTRIES]: '++id, wakeTime',
    })
    // Version 7: adds the movement entries table, listed by the time the user moved.
    this.version(7).stores({
      [MOOD_ENTRIES]: '++id, createdAt',
      [THOUGHT_RECORDS]: '++id, createdAt',
      [COPING_ITEMS]: '++id',
      [SLEEP_ENTRIES]: '++id, wakeTime',
      [MOVEMENT_ENTRIES]: '++id, movedAt',
    })
    // Version 8: adds the downtime entries table, listed by the time the user did them.
    this.version(8).stores({
      [MOOD_ENTRIES]: '++id, createdAt',
      [THOUGHT_RECORDS]: '++id, createdAt',
      [COPING_ITEMS]: '++id',
      [SLEEP_ENTRIES]: '++id, wakeTime',
      [MOVEMENT_ENTRIES]: '++id, movedAt',
      [DOWNTIME_ENTRIES]: '++id, doneAt',
    })
    // Version 9: adds the chips table, keyed by a stable id. Entries already store the ids of the
    // default chips, so they need no change; the upgrade only adds the exercise and activity defaults.
    this.version(9)
      .stores({
        [MOOD_ENTRIES]: '++id, createdAt',
        [THOUGHT_RECORDS]: '++id, createdAt',
        [COPING_ITEMS]: '++id',
        [SLEEP_ENTRIES]: '++id, wakeTime',
        [MOVEMENT_ENTRIES]: '++id, movedAt',
        [DOWNTIME_ENTRIES]: '++id, doneAt',
        [CHIPS]: 'id, list',
      })
      .upgrade(async (transaction) => {
        await transaction.table(CHIPS).bulkPut([...defaultChips(['exercise', 'activity'])])
      })
    // Version 10: emotions join the chips. Mood entries and thought records already store the names
    // of the default emotions, which become their ids, so entries need no change; the upgrade only
    // adds the emotion defaults, and leaves every other chip as the user made it.
    this.version(SCHEMA_VERSION)
      .stores({
        [MOOD_ENTRIES]: '++id, createdAt',
        [THOUGHT_RECORDS]: '++id, createdAt',
        [COPING_ITEMS]: '++id',
        [SLEEP_ENTRIES]: '++id, wakeTime',
        [MOVEMENT_ENTRIES]: '++id, movedAt',
        [DOWNTIME_ENTRIES]: '++id, doneAt',
        [CHIPS]: 'id, list',
      })
      .upgrade(async (transaction) => {
        await transaction.table(CHIPS).bulkPut([...defaultChips(['emotion'])])
      })

    // A brand-new library and chip lists start with their defaults. This runs only when the
    // database is created, never on a plain reopen, so what the user edits or archives stays that way.
    this.on('populate', async (transaction) => {
      await transaction.table(COPING_ITEMS).bulkAdd([...starterItems()])
      await transaction.table(CHIPS).bulkAdd([...defaultChips()])
    })
  }
}

export const db = new CebeteDb()
