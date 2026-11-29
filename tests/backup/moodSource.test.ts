import { beforeEach, describe, expect, it } from 'vitest'

import { createBackup, serializeBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { backupText, currentEntry, currentTables } from '@tests/helpers/backup'
import { oneEmotion } from '@tests/helpers/mood'

beforeEach(async () => {
  await db.moodEntries.clear()
})

describe('backing up mood entries that have a source', () => {
  it('gives back the same moods with their sources after the data is wiped', async () => {
    await addMoodEntry({
      ...oneEmotion('happy', 8),
      note: 'beat the boss',
      source: { tracker: 'downtime', id: 4 },
    })
    await addMoodEntry({ ...oneEmotion('calm', 5), source: { tracker: 'sleep', id: 2 } })
    await addMoodEntry(oneEmotion('sad', 3))
    const original = await db.moodEntries.orderBy('id').toArray()
    const text = serializeBackup(await createBackup())

    await db.moodEntries.clear()
    await restoreBackup(parseBackup(text))

    const restored = await db.moodEntries.orderBy('id').toArray()

    expect(restored).toEqual(original)
    expect(restored.map((entry) => entry.source)).toEqual([
      { tracker: 'downtime', id: 4 },
      { tracker: 'sleep', id: 2 },
      undefined,
    ])
  })

  it('leaves nothing out of the backup because of a source', async () => {
    await addMoodEntry({ ...oneEmotion('happy', 8), source: { tracker: 'movement', id: 1 } })

    const { skipped, counts } = await createBackup()

    expect(skipped).toBe(0)
    expect(counts.moodEntries).toBe(1)
  })
})

describe('an older backup', () => {
  it('restores with its moods intact and no sources, when made before sources existed', async () => {
    await addMoodEntry({ ...oneEmotion('happy', 8), source: { tracker: 'downtime', id: 4 } })

    const parsed = parseBackup(
      backupText({
        tables: currentTables([currentEntry(1, 'sad', 7, { note: 'old' }), currentEntry(2)]),
      }),
    )

    await restoreBackup(parsed)

    const restored = await db.moodEntries.orderBy('id').toArray()

    expect(restored).toHaveLength(2)
    expect(restored[0]).toMatchObject({ note: 'old' })
    for (const entry of restored) {
      expect(entry).not.toHaveProperty('source')
    }
  })
})

describe('a mood entry with a source that is not well formed in a backup', () => {
  it('is accepted and restored, and never refuses the file', async () => {
    const parsed = parseBackup(
      backupText({
        tables: currentTables([
          currentEntry(1, 'calm', 4, { source: { tracker: 'mood', id: 1 } }),
          currentEntry(2, 'sad', 7, { source: 'not a source' }),
        ]),
      }),
    )

    await restoreBackup(parsed)

    expect(await db.moodEntries.count()).toBe(2)
  })
})
