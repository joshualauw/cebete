import { beforeEach, describe, expect, it } from 'vitest'

import { describeCounts } from '@/backup/describe'
import { createBackup, serializeBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { addMovementEntry } from '@/movement/repository'
import { backupText, currentEntry, currentTables } from '@tests/helpers/backup'
import { oneEmotion } from '@tests/helpers/mood'

const HOUR = 60 * 60 * 1000
const NOW = Date.now()

beforeEach(async () => {
  await db.movementEntries.clear()
  await db.moodEntries.clear()
})

describe('backing up movement entries', () => {
  it('gives back the same entries, with ids, exercises and notes, after the data is wiped', async () => {
    await addMovementEntry({
      movedAt: NOW - 5 * HOUR,
      exercises: ['legDay', 'coreDay'],
      note: 'heavy',
    })
    await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['jogging'] })
    const original = await db.movementEntries.orderBy('id').toArray()
    const text = serializeBackup(await createBackup())

    await db.movementEntries.clear()
    await restoreBackup(parseBackup(text))

    expect(await db.movementEntries.orderBy('id').toArray()).toEqual(original)
  })

  it('counts the entries under their own name, and says them in words', async () => {
    await addMovementEntry({ movedAt: NOW - 5 * HOUR, exercises: ['sport'] })

    const backup = await createBackup()

    expect(backup.counts.movementEntries).toBe(1)
    expect(describeCounts({ movementEntries: 1 })).toBe('1 movement entry')
    expect(describeCounts({ movementEntries: 2 })).toBe('2 movement entries')
  })

  it('replaces the entries on the device, it does not merge', async () => {
    await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })

    await restoreBackup(
      parseBackup(
        backupText({
          tables: currentTables([], [], [], [], [{ id: 7, movedAt: 100, exercises: ['fullBody'] }]),
        }),
      ),
    )

    expect(await db.movementEntries.toArray()).toEqual([
      { id: 7, movedAt: 100, exercises: ['fullBody'] },
    ])
  })
})

describe('an older backup', () => {
  it('restores a version 6 backup with an empty movement log and the rest intact', async () => {
    await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })
    const text = backupText({
      version: 6,
      tables: {
        moodEntries: [currentEntry(1, 'sad', 7)],
        thoughtRecords: [],
        copingItems: [],
        sleepEntries: [],
      },
    })

    const parsed = parseBackup(text)
    await restoreBackup(parsed)

    expect(parsed.counts.movementEntries).toBe(0)
    expect(await db.movementEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(1)
  })
})

describe('a damaged movement entry in a backup', () => {
  it.each([
    ['no time', { id: 1, exercises: ['sport'] }],
    ['no exercises', { id: 1, movedAt: 5, exercises: [] }],
    ['an unknown exercise', { id: 1, movedAt: 5, exercises: ['yoga'] }],
    ['no id', { movedAt: 5, exercises: ['sport'] }],
  ])(
    'refuses a file with an entry that has %s, and leaves the device as it was',
    async (_label, row) => {
      await addMoodEntry(oneEmotion('calm', 4))
      await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })
      const before = await db.movementEntries.toArray()

      expect(() =>
        parseBackup(backupText({ tables: currentTables([], [], [], [], [row]) })),
      ).toThrow()

      expect(await db.movementEntries.toArray()).toEqual(before)
    },
  )
})
