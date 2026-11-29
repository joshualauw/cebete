import { beforeEach, describe, expect, it } from 'vitest'

import { describeCounts } from '@/backup/describe'
import { createBackup, serializeBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import { db } from '@/db/db'
import { addDowntimeEntry } from '@/downtime/repository'
import { addMoodEntry } from '@/mood/repository'
import { backupText, currentEntry, currentTables } from '@tests/helpers/backup'
import { oneEmotion } from '@tests/helpers/mood'

const HOUR = 60 * 60 * 1000
const NOW = Date.now()

beforeEach(async () => {
  await db.downtimeEntries.clear()
  await db.moodEntries.clear()
})

describe('backing up downtime entries', () => {
  it('gives back the same entries, with ids, activities, minutes and notes, after the data is wiped', async () => {
    await addDowntimeEntry({
      doneAt: NOW - 5 * HOUR,
      activity: 'reading',
      minutes: 45,
      note: 'a good chapter',
    })
    await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'meditation', minutes: 10 })
    const original = await db.downtimeEntries.orderBy('id').toArray()
    const text = serializeBackup(await createBackup())

    await db.downtimeEntries.clear()
    await restoreBackup(parseBackup(text))

    expect(await db.downtimeEntries.orderBy('id').toArray()).toEqual(original)
  })

  it('counts the entries under their own name, and says them in words', async () => {
    await addDowntimeEntry({ doneAt: NOW - 5 * HOUR, activity: 'gaming', minutes: 30 })

    const backup = await createBackup()

    expect(backup.counts.downtimeEntries).toBe(1)
    expect(describeCounts({ downtimeEntries: 1 })).toBe('1 downtime entry')
    expect(describeCounts({ downtimeEntries: 2 })).toBe('2 downtime entries')
  })

  it('replaces the entries on the device, it does not merge', async () => {
    await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'gaming', minutes: 30 })

    await restoreBackup(
      parseBackup(
        backupText({
          tables: currentTables(
            [],
            [],
            [],
            [],
            [],
            [{ id: 7, doneAt: 100, activity: 'writing', minutes: 25 }],
          ),
        }),
      ),
    )

    expect(await db.downtimeEntries.toArray()).toEqual([
      { id: 7, doneAt: 100, activity: 'writing', minutes: 25 },
    ])
  })
})

describe('an older backup', () => {
  it('restores a version 7 backup with an empty downtime log and the rest intact', async () => {
    await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'gaming', minutes: 30 })
    const text = backupText({
      version: 7,
      tables: {
        moodEntries: [currentEntry(1, 'sad', 7)],
        thoughtRecords: [],
        copingItems: [],
        sleepEntries: [],
        movementEntries: [],
      },
    })

    const parsed = parseBackup(text)
    await restoreBackup(parsed)

    expect(parsed.counts.downtimeEntries).toBe(0)
    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(1)
  })
})

describe('a damaged downtime entry in a backup', () => {
  it.each([
    ['no time', { id: 1, activity: 'reading', minutes: 5 }],
    ['no activity', { id: 1, doneAt: 5, minutes: 5 }],
    ['an unknown activity', { id: 1, doneAt: 5, activity: 'yoga', minutes: 5 }],
    ['no minutes', { id: 1, doneAt: 5, activity: 'reading' }],
    ['minutes out of range', { id: 1, doneAt: 5, activity: 'reading', minutes: 721 }],
    ['no id', { doneAt: 5, activity: 'reading', minutes: 5 }],
  ])(
    'refuses a file with an entry that has %s, and leaves the device as it was',
    async (_label, row) => {
      await addMoodEntry(oneEmotion('calm', 4))
      await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 5 })
      const before = await db.downtimeEntries.toArray()

      expect(() =>
        parseBackup(backupText({ tables: currentTables([], [], [], [], [], [row]) })),
      ).toThrow()

      expect(await db.downtimeEntries.toArray()).toEqual(before)
    },
  )
})
