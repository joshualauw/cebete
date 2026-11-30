import { beforeEach, describe, expect, it } from 'vitest'

import { createBackup, serializeBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { describeCounts } from '@/backup/describe'
import { restoreBackup } from '@/backup/restore'
import { db, SCHEMA_VERSION } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { addSleepEntry } from '@/sleep/repository'
import { backupText, currentEntry, currentTables } from '@tests/helpers/backup'
import { oneEmotion } from '@tests/helpers/mood'

const HOUR = 60 * 60 * 1000
const NOW = Date.now()

beforeEach(async () => {
  await db.sleepEntries.clear()
  await db.moodEntries.clear()
})

describe('backing up sleep entries', () => {
  it('gives back the same entries, with ids and notes, after the data is wiped', async () => {
    await addSleepEntry({ bedTime: NOW - 20 * HOUR, wakeTime: NOW - 12 * HOUR, note: 'restless' })
    await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })
    const original = await db.sleepEntries.orderBy('id').toArray()
    const text = serializeBackup(await createBackup())

    await db.sleepEntries.clear()
    await restoreBackup(parseBackup(text))

    expect(await db.sleepEntries.orderBy('id').toArray()).toEqual(original)
  })

  it('counts the entries under their own name, and says them in words', async () => {
    await addSleepEntry({ bedTime: NOW - 20 * HOUR, wakeTime: NOW - 12 * HOUR })
    await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })

    const backup = await createBackup()

    expect(backup.counts.sleepEntries).toBe(2)
    expect(backup.file.tables.sleepEntries).toHaveLength(2)
    expect(describeCounts({ sleepEntries: 1 })).toBe('1 sleep entry')
    expect(describeCounts({ sleepEntries: 2 })).toBe('2 sleep entries')
  })

  it('replaces the entries on the device, it does not merge', async () => {
    await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })

    await restoreBackup(
      parseBackup(
        backupText({
          tables: currentTables([], [], [], [{ id: 7, bedTime: 100, wakeTime: 200, note: 'old' }]),
        }),
      ),
    )

    expect(await db.sleepEntries.toArray()).toEqual([
      { id: 7, bedTime: 100, wakeTime: 200, note: 'old' },
    ])
  })

  it('lets new entries continue after the restored ones, without reusing an id', async () => {
    await restoreBackup(
      parseBackup(
        backupText({ tables: currentTables([], [], [], [{ id: 5, bedTime: 1, wakeTime: 2 }]) }),
      ),
    )

    const added = await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })

    expect(added.id).toBeGreaterThan(5)
  })
})

describe('an older backup', () => {
  it('restores a version 5 backup with an empty sleep log and the rest intact', async () => {
    await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })
    const text = backupText({
      version: 5,
      tables: { moodEntries: [currentEntry(1, 'sad', 7)], thoughtRecords: [], copingItems: [] },
    })

    const parsed = parseBackup(text)
    await restoreBackup(parsed)

    expect(parsed.counts.sleepEntries).toBe(0)
    expect(await db.sleepEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(1)
  })

  it('does not accept a current backup that is missing the sleep entries table', () => {
    const text = backupText({
      tables: { moodEntries: [], thoughtRecords: [], copingItems: [] },
    })

    expect(() => parseBackup(text)).toThrow()
  })
})

describe('a backup made by a newer version of the app', () => {
  it('is refused, so this version never reads data it does not understand', () => {
    expect(() => parseBackup(backupText({ version: SCHEMA_VERSION + 1 }))).toThrow()
  })
})

describe('a damaged sleep entry in a backup', () => {
  it.each([
    ['no bed time', { id: 1, wakeTime: 2 }],
    ['a wake-up before bed', { id: 1, bedTime: 9, wakeTime: 2 }],
    ['more than 24 hours', { id: 1, bedTime: 0, wakeTime: 90_000_000 }],
    ['no id', { bedTime: 1, wakeTime: 2 }],
  ])(
    'refuses a file with an entry that has %s, and leaves the device as it was',
    async (_l, row) => {
      await addMoodEntry(oneEmotion('calm', 4))
      await addSleepEntry({ bedTime: NOW - 9 * HOUR, wakeTime: NOW - HOUR })
      const before = await db.sleepEntries.toArray()

      expect(() => parseBackup(backupText({ tables: currentTables([], [], [], [row]) }))).toThrow()

      expect(await db.sleepEntries.toArray()).toEqual(before)
    },
  )

  it('refuses a file where two entries share an id', () => {
    const rows = [
      { id: 1, bedTime: 1, wakeTime: 2 },
      { id: 1, bedTime: 3, wakeTime: 4 },
    ]

    expect(() => parseBackup(backupText({ tables: currentTables([], [], [], rows) }))).toThrow()
  })
})
