import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { addChip, deleteChip, setChipArchived } from '@/chips/changes'
import { defaultChips } from '@/chips/defaults'
import { listChips } from '@/chips/repository'
import { ChipNotFoundError, InvalidChipError, MAX_CHIPS_PER_LIST } from '@/chips/rules'
import { chipsInUse } from '@/chips/usage'
import { chipUses } from '@/chips/uses'
import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await resetChips()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
})

afterEach(async () => {
  await resetChips()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
})

describe('where entries use chips', () => {
  it('knows the movement, downtime, mood and thought entries, and the list each one belongs to', () => {
    expect(chipUses.map(({ list, table }) => [list, table])).toEqual([
      ['exercise', 'movementEntries'],
      ['activity', 'downtimeEntries'],
      ['emotion', 'moodEntries'],
      ['emotion', 'thoughtRecords'],
    ])
  })
})

describe('chipsInUse', () => {
  it('is empty when no entry exists', async () => {
    expect([...(await chipsInUse('exercise'))]).toEqual([])
    expect([...(await chipsInUse('activity'))]).toEqual([])
  })

  it('finds every exercise of every movement entry, however many an entry names', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['legDay', 'coreDay'] })
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })

    expect([...(await chipsInUse('exercise'))].sort()).toEqual(['coreDay', 'legDay', 'sport'])
  })

  it('finds the activity of a downtime entry', async () => {
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'gaming', minutes: 30 })

    expect([...(await chipsInUse('activity'))]).toEqual(['gaming'])
  })

  it('keeps the two lists apart', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['legDay'] })
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'gaming', minutes: 30 })

    expect([...(await chipsInUse('exercise'))]).toEqual(['legDay'])
    expect([...(await chipsInUse('activity'))]).toEqual(['gaming'])
  })

  it('counts a damaged row that still names the chip, so a recoverable entry is never orphaned', async () => {
    await db.table('movementEntries').add({ movedAt: 'not a time', exercises: ['jogging'] })
    await db.table('downtimeEntries').add({ activity: 'writing', minutes: 'many' })

    expect([...(await chipsInUse('exercise'))]).toEqual(['jogging'])
    expect([...(await chipsInUse('activity'))]).toEqual(['writing'])
  })

  it('ignores anything in a row that is not text', async () => {
    await db.table('movementEntries').add({ movedAt: MOVED, exercises: [3, null, 'sport'] })
    await db.table('downtimeEntries').add({ doneAt: MOVED, activity: 7, minutes: 5 })

    expect([...(await chipsInUse('exercise'))]).toEqual(['sport'])
    expect([...(await chipsInUse('activity'))]).toEqual([])
  })
})

describe('deleteChip', () => {
  it('deletes an archived chip that no entry uses, and only that chip', async () => {
    await setChipArchived('jogging', true)

    await deleteChip('jogging')

    expect(await db.chips.get('jogging')).toBeUndefined()
    expect((await listChips('exercise')).map((chip) => chip.id)).toEqual([
      'fullBody',
      'legDay',
      'coreDay',
      'sport',
    ])
    expect(await db.chips.count()).toBe(defaultChips().length - 1)
  })

  it('frees the name, so the same name can be added again', async () => {
    const yoga = await addChip('exercise', 'Yoga')
    await setChipArchived(yoga.id, true)

    await expect(addChip('exercise', 'yoga')).rejects.toThrow(InvalidChipError)

    await deleteChip(yoga.id)

    expect((await addChip('exercise', 'Yoga')).label).toBe('Yoga')
  })

  it('frees a place in the 30-chip limit', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: MAX_CHIPS_PER_LIST - 5 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'exercise' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: index === 0,
      })),
    )

    await expect(addChip('exercise', 'One too many')).rejects.toThrow(InvalidChipError)

    await deleteChip('extra-0')

    expect((await addChip('exercise', 'One too many')).label).toBe('One too many')
  })

  it('refuses an active chip, in plain words, and keeps it', async () => {
    await expect(deleteChip('jogging')).rejects.toThrow(
      new InvalidChipError('chip', 'Archive the chip before deleting it.'),
    )
    expect(await db.chips.get('jogging')).toBeDefined()
  })

  it.each([
    ['a movement entry', () => db.movementEntries.add({ movedAt: MOVED, exercises: ['jogging'] })],
    [
      'a damaged movement entry',
      () => db.table('movementEntries').add({ movedAt: 'x', exercises: ['jogging'] }),
    ],
  ])('refuses a chip that %s uses, in plain words, and keeps it', async (_label, useIt) => {
    await setChipArchived('jogging', true)
    await useIt()

    await expect(deleteChip('jogging')).rejects.toThrow(
      new InvalidChipError('chip', 'An entry uses this chip, so it cannot be deleted.'),
    )
    expect(await db.chips.get('jogging')).toBeDefined()
  })

  it('refuses an activity that a downtime entry uses', async () => {
    await setChipArchived('gaming', true)
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'gaming', minutes: 30 })

    await expect(deleteChip('gaming')).rejects.toThrow(InvalidChipError)
    expect(await db.chips.get('gaming')).toBeDefined()
  })

  it('does not mistake an exercise for an activity: another list never blocks a delete', async () => {
    await setChipArchived('sport', true)
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'sport', minutes: 30 })

    await deleteChip('sport')

    expect(await db.chips.get('sport')).toBeUndefined()
  })

  it('allows the delete again once the entry that used the chip is gone', async () => {
    await setChipArchived('jogging', true)
    const id = await db.movementEntries.add({ movedAt: MOVED, exercises: ['jogging'] })

    await expect(deleteChip('jogging')).rejects.toThrow(InvalidChipError)

    await db.movementEntries.delete(id)
    await deleteChip('jogging')

    expect(await db.chips.get('jogging')).toBeUndefined()
  })

  it('reports a chip that has already gone', async () => {
    await expect(deleteChip('nothing-here')).rejects.toThrow(ChipNotFoundError)
  })

  it('leaves the entries that other chips belong to untouched', async () => {
    await setChipArchived('jogging', true)
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['legDay'] })

    await deleteChip('jogging')

    expect(await db.movementEntries.count()).toBe(1)
  })
})

describe('emotions in use', () => {
  const thought = {
    thought: 'I will fail',
    belief: 8,
    createdAt: MOVED,
  }

  it('finds the emotions of mood entries', async () => {
    await db.moodEntries.add({
      emotions: [
        { emotion: 'calm', intensity: 5 },
        { emotion: 'sad', intensity: 3 },
      ],
      createdAt: MOVED,
    })

    expect([...(await chipsInUse('emotion'))].sort()).toEqual(['calm', 'sad'])
  })

  it('finds the emotions of thought records, and the ones re-rated in their challenge', async () => {
    await db.thoughtRecords.add({
      ...thought,
      emotions: [{ emotion: 'anxious', intensity: 7 }],
      challenge: { balanced: 'ok', belief: 3, emotions: [{ emotion: 'lonely', intensity: 2 }] },
    })

    expect([...(await chipsInUse('emotion'))].sort()).toEqual(['anxious', 'lonely'])
  })

  it('counts a damaged mood entry or thought record that still names the emotion', async () => {
    await db.table('moodEntries').add({ createdAt: 'x', emotions: [{ emotion: 'tired' }] })
    await db.table('thoughtRecords').add({ emotions: [{ emotion: 'angry', intensity: 'high' }] })

    expect([...(await chipsInUse('emotion'))].sort()).toEqual(['angry', 'tired'])
  })

  it('ignores a rating that has no emotion name, and anything that is not a list', async () => {
    await db.table('moodEntries').add({ emotions: [{ intensity: 3 }, 7, null] })
    await db.table('thoughtRecords').add({ emotions: 'calm', challenge: { emotions: 5 } })

    expect([...(await chipsInUse('emotion'))]).toEqual([])
  })

  it('does not mix emotions with exercises or activities', async () => {
    await db.moodEntries.add({ emotions: [{ emotion: 'calm', intensity: 5 }], createdAt: MOVED })
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })

    expect([...(await chipsInUse('emotion'))]).toEqual(['calm'])
    expect([...(await chipsInUse('exercise'))]).toEqual(['sport'])
    expect([...(await chipsInUse('activity'))]).toEqual([])
  })

  it('deletes an archived emotion that nothing uses', async () => {
    await setChipArchived('lonely', true)

    await deleteChip('lonely')

    expect(await db.chips.get('lonely')).toBeUndefined()
    expect((await listChips('emotion')).map((chip) => chip.id)).not.toContain('lonely')
  })

  it.each([
    [
      'a mood entry',
      () =>
        db.moodEntries.add({ emotions: [{ emotion: 'lonely', intensity: 5 }], createdAt: MOVED }),
    ],
    [
      'a thought record',
      () =>
        db.thoughtRecords.add({
          ...thought,
          emotions: [{ emotion: 'lonely', intensity: 5 }],
        }),
    ],
    [
      'the challenge of a thought record',
      () =>
        db.thoughtRecords.add({
          ...thought,
          emotions: [{ emotion: 'sad', intensity: 5 }],
          challenge: { balanced: 'ok', belief: 3, emotions: [{ emotion: 'lonely', intensity: 1 }] },
        }),
    ],
  ])('refuses to delete an emotion that %s uses, and keeps it', async (_label, useIt) => {
    await setChipArchived('lonely', true)
    await useIt()

    await expect(deleteChip('lonely')).rejects.toThrow(
      new InvalidChipError('chip', 'An entry uses this chip, so it cannot be deleted.'),
    )
    expect(await db.chips.get('lonely')).toBeDefined()
  })

  it('refuses to delete an active emotion', async () => {
    await expect(deleteChip('lonely')).rejects.toThrow(InvalidChipError)
  })

  it('does not let a mood entry that names an exercise stop an emotion from being deleted', async () => {
    await setChipArchived('lonely', true)
    await db.table('moodEntries').add({ emotions: [{ emotion: 'sport', intensity: 5 }] })

    await deleteChip('lonely')

    expect(await db.chips.get('lonely')).toBeUndefined()
  })
})
