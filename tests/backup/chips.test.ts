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
import { addMovementEntry } from '@/movement/repository'
import { resetChips } from '@tests/helpers/chips'
import { backupText, currentTables } from '@tests/helpers/backup'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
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
    await db.chips.update('legDay', { label: 'Squat day', position: 9 })
    await db.chips.update('sport', { hidden: true })
    await db.chips.add({ id: 'yoga', list: 'exercise', label: 'Yoga', position: 10, hidden: false })
    const original = sortedById(await db.chips.toArray())
    const text = serializeBackup(await createBackup())

    await db.chips.clear()
    await restoreBackup(parseBackup(text))

    expect(sortedById(await db.chips.toArray())).toEqual(original)
  })

  it('keeps an entry and its chip together through a wipe and a restore', async () => {
    await db.chips.update('jogging', { label: 'Running' })
    await addMovementEntry({ movedAt: MOVED, exercises: ['jogging'] })
    const text = serializeBackup(await createBackup())

    await db.movementEntries.clear()
    await resetChips()
    await restoreBackup(parseBackup(text))

    expect(await db.chips.get('jogging')).toMatchObject({ label: 'Running' })
    expect((await db.movementEntries.toArray())[0]?.exercises).toEqual(['jogging'])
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
    'restores a version %i backup with the default chips and the right entries',
    async (version) => {
      const tables = {
        ...currentTables([], [], [], [], [{ id: 3, movedAt: 100, exercises: ['legDay'] }]),
      }

      delete tables.chips
      if (version === 7) {
        delete tables.downtimeEntries
      }

      const parsed = parseBackup(backupText({ version, tables }))

      expect(sortedById(chipsOf(parsed))).toEqual(sortedById(defaultChips()))
      expect(parsed.counts.movementEntries).toBe(1)

      await db.chips.clear()
      await restoreBackup(parsed)

      expect(await db.chips.count()).toBe(defaultChips().length)
      expect(await db.movementEntries.toArray()).toEqual([
        { id: 3, movedAt: 100, exercises: ['legDay'] },
      ])
    },
  )

  it('refuses a current backup that has no chips table, as it would for any other table', () => {
    const tables = { ...currentTables([]) }

    delete tables.chips

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })
})

describe('an entry that points at a chip the backup does not hold', () => {
  it('restores with a hidden chip labelled by its id, so the entry is kept', async () => {
    const tables = currentTables(
      [],
      [],
      [],
      [],
      [{ id: 1, movedAt: 100, exercises: ['legDay', 'yoga'] }],
      [{ id: 1, doneAt: 100, activity: 'knitting', minutes: 20 }],
    )

    const parsed = parseBackup(backupText({ tables }))
    const chips = chipsOf(parsed)

    expect(chips.find((chip) => chip.id === 'yoga')).toEqual({
      id: 'yoga',
      list: 'exercise',
      label: 'yoga',
      position: 5,
      hidden: true,
    })
    expect(chips.find((chip) => chip.id === 'knitting')).toEqual({
      id: 'knitting',
      list: 'activity',
      label: 'knitting',
      position: 4,
      hidden: true,
    })
    expect(chips).toHaveLength(defaultChips().length + 2)

    await restoreBackup(parsed)

    expect(await db.movementEntries.count()).toBe(1)
    expect(await db.chips.get('yoga')).toMatchObject({ hidden: true })
  })

  it('adds one hidden chip for an id that several entries use', () => {
    const tables = currentTables(
      [],
      [],
      [],
      [],
      [
        { id: 1, movedAt: 100, exercises: ['yoga'] },
        { id: 2, movedAt: 200, exercises: ['yoga', 'legDay'] },
      ],
    )

    const chips = chipsOf(parseBackup(backupText({ tables })))

    expect(chips.filter((chip) => chip.id === 'yoga')).toHaveLength(1)
  })

  it('does not add a second chip for an id that already belongs to another list', () => {
    const tables = currentTables(
      [],
      [],
      [],
      [],
      [],
      [{ id: 1, doneAt: 100, activity: 'sport', minutes: 20 }],
    )

    const chips = chipsOf(parseBackup(backupText({ tables })))

    expect(chips.filter((chip) => chip.id === 'sport')).toHaveLength(1)
  })
})

describe('a damaged chip in a backup', () => {
  it.each([
    ['no id', { list: 'exercise', label: 'Yoga', position: 9, hidden: false }],
    ['no label', { id: 'yoga', list: 'exercise', position: 9, hidden: false }],
    ['a blank label', { id: 'yoga', list: 'exercise', label: ' ', position: 9, hidden: false }],
    [
      'a list that does not exist',
      { id: 'yoga', list: 'mood', label: 'Yoga', position: 9, hidden: false },
    ],
    [
      'a position that is not a number',
      { id: 'yoga', list: 'exercise', label: 'Yoga', position: 'x', hidden: false },
    ],
    ['no hidden flag', { id: 'yoga', list: 'exercise', label: 'Yoga', position: 9 }],
  ])(
    'refuses a file with a chip that has %s, and leaves the device as it was',
    async (_label, row) => {
      const before = await db.chips.toArray()
      const tables = currentTables([], [], [], [], [], [], [...defaultChips(), row])

      expect(refusal(backupText({ tables }))).toBe('damaged')
      expect(await db.chips.toArray()).toEqual(before)
    },
  )

  it('refuses a file where two chips share an id', () => {
    const tables = currentTables([], [], [], [], [], [], [...defaultChips(), ...defaultChips()])

    expect(refusal(backupText({ tables }))).toBe('damaged')
  })
})

describe('a backup made before a chip was deleted', () => {
  it('brings the chip back when it is restored, with its place and its archived state', async () => {
    const yoga = await addChip('exercise', 'Yoga')
    await setChipArchived(yoga.id, true)
    const text = serializeBackup(await createBackup())

    await deleteChip(yoga.id)
    expect(await db.chips.get(yoga.id)).toBeUndefined()
    await restoreBackup(parseBackup(text))

    expect(await db.chips.get(yoga.id)).toEqual({ ...yoga, hidden: true })
  })

  it('restores the entries made before the delete, still pointing at chips that exist', async () => {
    const yoga = await addChip('exercise', 'Yoga')
    await addMovementEntry({ movedAt: MOVED, exercises: [yoga.id, 'legDay'] })
    const text = serializeBackup(await createBackup())

    await db.movementEntries.clear()
    await setChipArchived(yoga.id, true)
    await deleteChip(yoga.id)
    await restoreBackup(parseBackup(text))

    expect((await db.movementEntries.toArray())[0]?.exercises).toEqual([yoga.id, 'legDay'])
    expect(await db.chips.get(yoga.id)).toMatchObject({ label: 'Yoga', hidden: false })
  })

  it('does not bring a deleted chip back into a backup made after the delete', async () => {
    const yoga = await addChip('exercise', 'Yoga')
    await setChipArchived(yoga.id, true)
    await deleteChip(yoga.id)

    const parsed = parseBackup(serializeBackup(await createBackup()))

    expect(chipsOf(parsed).map((chip) => chip.id)).not.toContain(yoga.id)
  })
})
