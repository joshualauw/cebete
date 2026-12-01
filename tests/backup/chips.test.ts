import { beforeEach, describe, expect, it } from 'vitest'

import { describeCounts, describeExport } from '@/backup/describe'
import { createBackup, serializeBackup } from '@/backup/export'
import { InvalidBackupError } from '@/backup/errors'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import type { ParsedBackup } from '@/backup/types'
import { addChip, deleteChip, setChipArchived } from '@/chips/changes'
import { defaultChips } from '@/chips/defaults'
import type { Chip } from '@/chips/types'
import { isChip } from '@/chips/validation'
import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { backupText, currentTables } from '@tests/helpers/backup'
import { resetChips } from '@tests/helpers/chips'

const WHEN = 1_700_000_000_000

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
  await resetChips()
})

function sortedById(chips: readonly Chip[]): Chip[] {
  return [...chips].sort((a, b) => a.id.localeCompare(b.id))
}

function chipsOf(backup: ParsedBackup): Chip[] {
  return (backup.tables.chips ?? []).filter(isChip)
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

describe('backing up the chips', () => {
  it('gives back renamed, reordered and hidden chips, and a chip the user added', async () => {
    await db.chips.update('happy', { label: 'Joyful', position: 19 })
    await db.chips.update('lonely', { hidden: true })
    await db.chips.add({
      id: 'wistful',
      list: 'emotion',
      label: 'Wistful',
      position: 20,
      hidden: false,
    })
    const original = sortedById(await db.chips.toArray())
    const text = serializeBackup(await createBackup())

    await db.chips.clear()
    await restoreBackup(parseBackup(text))

    expect(sortedById(await db.chips.toArray())).toEqual(original)
  })

  it('keeps an entry and its chip together through a wipe and a restore', async () => {
    await db.chips.update('hopeful', { label: 'Optimistic' })
    await addMoodEntry({ emotions: [{ emotion: 'hopeful', intensity: 4 }] })
    const text = serializeBackup(await createBackup())

    await db.moodEntries.clear()
    await resetChips()
    await restoreBackup(parseBackup(text))

    expect(await db.chips.get('hopeful')).toMatchObject({ label: 'Optimistic' })
    expect((await db.moodEntries.toArray())[0]?.emotions).toEqual([
      { emotion: 'hopeful', intensity: 4 },
    ])
  })

  it('leaves the chips out of the entry counts and messages', async () => {
    const result = await createBackup()

    expect(result.counts).not.toHaveProperty('chips')
    expect(describeCounts(result.counts)).not.toMatch(/chip/i)
    expect(describeExport(result.counts, 0)).not.toMatch(/chip/i)

    const parsed = parseBackup(serializeBackup(result))

    expect(parsed.counts).not.toHaveProperty('chips')
  })
})

describe('a backup made before chips existed', () => {
  it.each([7, 8])(
    'restores a version %i backup with the default chips, ignoring its routine entries',
    async (version) => {
      const tables: Record<string, unknown> = {
        ...currentTables([
          { id: 3, emotions: [{ emotion: 'calm', intensity: 4 }], createdAt: WHEN },
        ]),
        sleepEntries: [{ id: 1, bedTime: 1, wakeTime: 2 }],
        movementEntries: [{ id: 3, movedAt: 100, exercises: ['legDay'] }],
        downtimeEntries: [{ id: 1, doneAt: 100, activity: 'gaming', minutes: 20 }],
      }

      delete tables.chips
      if (version === 7) {
        delete tables.downtimeEntries
      }

      const parsed = parseBackup(backupText({ version, tables }))

      expect(sortedById(chipsOf(parsed))).toEqual(sortedById(defaultChips()))
      expect(parsed.counts.moodEntries).toBe(1)
      expect(parsed.counts).not.toHaveProperty('movementEntries')

      await db.chips.clear()
      await restoreBackup(parsed)

      expect(await db.chips.count()).toBe(defaultChips().length)
      expect(await db.moodEntries.count()).toBe(1)
      expect(db.tables.map((table) => table.name)).not.toContain('movementEntries')
    },
  )

  it('refuses a current backup that has no chips table, as it would for any other table', () => {
    const tables = { ...currentTables([]) }

    delete tables.chips

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })
})

describe('an entry that points at a chip the backup does not hold', () => {
  const wistfulMood = { id: 1, emotions: [{ emotion: 'wistful', intensity: 4 }], createdAt: WHEN }
  const wearyRecord = {
    id: 1,
    emotions: [{ emotion: 'weary', intensity: 5 }],
    thought: 't',
    belief: 5,
    createdAt: WHEN,
  }

  it('restores with an archived chip labelled by its id, so the entry is kept', async () => {
    const tables = currentTables([wistfulMood], [wearyRecord])

    const parsed = parseBackup(backupText({ tables }))
    const chips = chipsOf(parsed)

    expect(chips.find((chip) => chip.id === 'wistful')).toEqual({
      id: 'wistful',
      list: 'emotion',
      label: 'wistful',
      position: 12,
      hidden: true,
    })
    expect(chips.find((chip) => chip.id === 'weary')).toEqual({
      id: 'weary',
      list: 'emotion',
      label: 'weary',
      position: 13,
      hidden: true,
    })
    expect(chips).toHaveLength(defaultChips().length + 2)

    await restoreBackup(parsed)

    expect(await db.moodEntries.count()).toBe(1)
    expect(await db.chips.get('wistful')).toMatchObject({ hidden: true })
  })

  it('adds one archived chip for an id that several entries use', () => {
    const tables = currentTables([wistfulMood, { ...wistfulMood, id: 2, createdAt: WHEN + 1 }])

    const chips = chipsOf(parseBackup(backupText({ tables })))

    expect(chips.filter((chip) => chip.id === 'wistful')).toHaveLength(1)
  })

  it('does not add a second chip for an id that already belongs to a chip', () => {
    const tables = currentTables([
      { id: 1, emotions: [{ emotion: 'calm', intensity: 4 }], createdAt: WHEN },
    ])

    const chips = chipsOf(parseBackup(backupText({ tables })))

    expect(chips.filter((chip) => chip.id === 'calm')).toHaveLength(1)
  })
})

describe('a damaged chip in a backup', () => {
  it.each([
    ['no id', { list: 'emotion', label: 'Yoga', position: 9, hidden: false }],
    ['no label', { id: 'yoga', list: 'emotion', position: 9, hidden: false }],
    ['a blank label', { id: 'yoga', list: 'emotion', label: ' ', position: 9, hidden: false }],
    [
      'a list that no longer exists',
      { id: 'yoga', list: 'exercise', label: 'Yoga', position: 9, hidden: false },
    ],
    [
      'a list that does not exist',
      { id: 'yoga', list: 'mood', label: 'Yoga', position: 9, hidden: false },
    ],
    [
      'a position that is not a number',
      { id: 'yoga', list: 'emotion', label: 'Yoga', position: 'x', hidden: false },
    ],
    ['no hidden flag', { id: 'yoga', list: 'emotion', label: 'Yoga', position: 9 }],
  ])(
    'refuses a file with a chip that has %s, and leaves the device as it was',
    async (_label, row) => {
      const before = await db.chips.toArray()
      const tables = currentTables([], [], [], [...defaultChips(), row])

      expect(refusal(backupText({ tables }))).toBe('damaged')
      expect(await db.chips.toArray()).toEqual(before)
    },
  )

  it('refuses a file where two chips share an id', () => {
    const tables = currentTables([], [], [], [...defaultChips(), ...defaultChips()])

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })
})

describe('a backup made before a chip was deleted', () => {
  it('brings the chip back when it is restored, with its place and its archived state', async () => {
    const wistful = await addChip('emotion', 'Wistful')
    await setChipArchived(wistful.id, true)
    const text = serializeBackup(await createBackup())

    await deleteChip(wistful.id)
    expect(await db.chips.get(wistful.id)).toBeUndefined()
    await restoreBackup(parseBackup(text))

    expect(await db.chips.get(wistful.id)).toEqual({ ...wistful, hidden: true })
  })

  it('restores the entries made before the delete, still pointing at chips that exist', async () => {
    const wistful = await addChip('emotion', 'Wistful')
    await addMoodEntry({
      emotions: [
        { emotion: wistful.id, intensity: 4 },
        { emotion: 'happy', intensity: 6 },
      ],
    })
    const text = serializeBackup(await createBackup())

    await db.moodEntries.clear()
    await setChipArchived(wistful.id, true)
    await deleteChip(wistful.id)
    await restoreBackup(parseBackup(text))

    expect((await db.moodEntries.toArray())[0]?.emotions.map((rating) => rating.emotion)).toEqual([
      wistful.id,
      'happy',
    ])
    expect(await db.chips.get(wistful.id)).toMatchObject({ label: 'Wistful', hidden: false })
  })

  it('does not bring a deleted chip back into a backup made after the delete', async () => {
    const wistful = await addChip('emotion', 'Wistful')
    await setChipArchived(wistful.id, true)
    await deleteChip(wistful.id)

    const parsed = parseBackup(serializeBackup(await createBackup()))

    expect(chipsOf(parsed).map((chip) => chip.id)).not.toContain(wistful.id)
  })
})
