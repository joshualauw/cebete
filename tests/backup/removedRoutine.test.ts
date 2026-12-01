import { beforeEach, describe, expect, it } from 'vitest'

import { InvalidBackupError } from '@/backup/errors'
import { createBackup, serializeBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import { defaultChips } from '@/chips/defaults'
import { isChip } from '@/chips/validation'
import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { backupText, currentEntry, currentTables } from '@tests/helpers/backup'
import { resetChips } from '@tests/helpers/chips'

const routineChips = [
  { id: 'legDay', list: 'exercise', label: 'Leg day', position: 0, hidden: false },
  { id: 'gaming', list: 'activity', label: 'Gaming', position: 0, hidden: false },
]

/** What a backup made while the Routine feature existed looked like, at version 10. */
function versionTenTables(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...currentTables(
      [currentEntry(1, 'calm', 4, { source: { tracker: 'movement', id: 1 } }), currentEntry(2)],
      [],
      [],
      [...defaultChips(), ...routineChips],
    ),
    sleepEntries: [{ id: 1, bedTime: 1, wakeTime: 2 }],
    movementEntries: [{ id: 1, movedAt: 100, exercises: ['legDay'] }],
    downtimeEntries: [{ id: 1, doneAt: 100, activity: 'gaming', minutes: 20 }],
    ...overrides,
  }
}

function refusal(text: string): string | undefined {
  try {
    parseBackup(text)
  } catch (error) {
    if (error instanceof InvalidBackupError) {
      return error.reason
    }
    throw error
  }

  return undefined
}

beforeEach(async () => {
  await db.moodEntries.clear()
  await resetChips()
})

describe('a new backup', () => {
  it('holds no routine data, and no table for it', async () => {
    await addMoodEntry({ emotions: [{ emotion: 'calm', intensity: 4 }] })

    const { file, counts } = await createBackup()

    expect(Object.keys(file.tables).sort()).toEqual([
      'chips',
      'copingItems',
      'moodEntries',
      'thoughtRecords',
    ])
    expect(Object.keys(counts)).toEqual(
      expect.not.arrayContaining(['sleepEntries', 'movementEntries', 'downtimeEntries']),
    )
    expect(serializeBackup({ file, counts, skipped: 0 })).not.toMatch(
      /routine|sleep|movement|downtime/i,
    )
  })
})

describe('a backup made while the Routine feature existed', () => {
  it('is accepted, with its routine rows ignored and left out of the counts', () => {
    const parsed = parseBackup(backupText({ version: 10, tables: versionTenTables() }))

    expect(parsed.counts).toEqual({ moodEntries: 2, thoughtRecords: 0, copingItems: 0 })
    expect(Object.keys(parsed.tables)).not.toContain('sleepEntries')
    expect(Object.keys(parsed.tables)).not.toContain('movementEntries')
    expect(Object.keys(parsed.tables)).not.toContain('downtimeEntries')
  })

  it('is accepted when it lists the routine tables with no rows, as one without routine entries does', () => {
    const tables = versionTenTables({
      sleepEntries: [],
      movementEntries: [],
      downtimeEntries: [],
    })

    expect(refusal(backupText({ version: 10, tables }))).toBeUndefined()
  })

  it('is accepted when its routine rows are damaged, since they are ignored', () => {
    const tables = versionTenTables({ sleepEntries: [{ nonsense: true }, 'x'] })

    expect(refusal(backupText({ version: 10, tables }))).toBeUndefined()
  })

  it('leaves out the exercise and activity chips and keeps every emotion chip', () => {
    const parsed = parseBackup(backupText({ version: 10, tables: versionTenTables() }))
    const chips = (parsed.tables.chips ?? []).filter(isChip)

    expect(chips.map((chip) => chip.id).sort()).toEqual(
      defaultChips()
        .map((chip) => chip.id)
        .sort(),
    )
  })

  it('takes the link to a routine entry off a mood entry and keeps the rest of it', () => {
    const parsed = parseBackup(backupText({ version: 10, tables: versionTenTables() }))

    expect(parsed.tables.moodEntries).toEqual([currentEntry(1, 'calm', 4), currentEntry(2)])
  })

  it('restores everything but the routine parts, over what the device holds', async () => {
    await addMoodEntry({ emotions: [{ emotion: 'sad', intensity: 9 }] })

    await restoreBackup(parseBackup(backupText({ version: 10, tables: versionTenTables() })))

    const entries = await db.moodEntries.orderBy('id').toArray()

    expect(entries).toEqual([currentEntry(1, 'calm', 4), currentEntry(2)])
    expect(await db.chips.count()).toBe(defaultChips().length)
  })

  it('still needs its tables to be there when it is a current one, so a damaged file cannot wipe data', () => {
    const tables = { ...currentTables([]) }

    delete tables.moodEntries

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })
})

describe('a current backup that names a routine table', () => {
  it.each(['sleepEntries', 'movementEntries', 'downtimeEntries'])(
    'is refused as damaged when it holds %s, since the app no longer writes it',
    (table) => {
      const tables = { ...currentTables([]), [table]: [] }

      expect(refusal(backupText({ tables }))).toBe('damaged')
    },
  )

  it('is refused as damaged when it holds a chip of a list that no longer exists', () => {
    const tables = currentTables([], [], [], [...defaultChips(), ...routineChips])

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })

  it('still refuses a table the app has never had', () => {
    expect(refusal(backupText({ version: 10, tables: versionTenTables({ secrets: [] }) }))).toBe(
      'damaged',
    )
  })
})
