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
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
})

afterEach(async () => {
  await resetChips()
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
})

describe('where entries use chips', () => {
  it('knows the mood entries and thought records, which both use emotion chips', () => {
    expect(chipUses.map(({ list, table }) => [list, table])).toEqual([
      ['emotion', 'moodEntries'],
      ['emotion', 'thoughtRecords'],
    ])
  })
})

describe('chipsInUse', () => {
  it('is empty when no entry exists', async () => {
    expect([...(await chipsInUse())]).toEqual([])
  })
})

describe('deleteChip', () => {
  it('deletes an archived chip that no entry uses, and only that chip', async () => {
    await setChipArchived('hopeful', true)

    await deleteChip('hopeful')

    expect(await db.chips.get('hopeful')).toBeUndefined()
    expect((await listChips('emotion')).map((chip) => chip.id)).not.toContain('hopeful')
    expect(await db.chips.count()).toBe(defaultChips().length - 1)
  })

  it('frees the name, so the same name can be added again', async () => {
    const yoga = await addChip('emotion', 'Wistful')
    await setChipArchived(yoga.id, true)

    await expect(addChip('emotion', 'wistful')).rejects.toThrow(InvalidChipError)

    await deleteChip(yoga.id)

    expect((await addChip('emotion', 'Wistful')).label).toBe('Wistful')
  })

  it('frees a place in the 30-chip limit', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: MAX_CHIPS_PER_LIST - defaultChips().length }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'emotion' as const,
        label: `Extra ${String(index)}`,
        position: 20 + index,
        hidden: index === 0,
      })),
    )

    await expect(addChip('emotion', 'One too many')).rejects.toThrow(InvalidChipError)

    await deleteChip('extra-0')

    expect((await addChip('emotion', 'One too many')).label).toBe('One too many')
  })

  it('refuses an active chip, in plain words, and keeps it', async () => {
    await expect(deleteChip('hopeful')).rejects.toThrow(
      new InvalidChipError('chip', 'Archive the chip before deleting it.'),
    )
    expect(await db.chips.get('hopeful')).toBeDefined()
  })

  it('reports a chip that has already gone', async () => {
    await expect(deleteChip('nothing-here')).rejects.toThrow(ChipNotFoundError)
  })

  it('allows the delete again once the entry that used the chip is gone', async () => {
    await setChipArchived('hopeful', true)
    const id = await db.moodEntries.add({
      emotions: [{ emotion: 'hopeful', intensity: 5 }],
      createdAt: MOVED,
    })

    await expect(deleteChip('hopeful')).rejects.toThrow(InvalidChipError)

    await db.moodEntries.delete(id)
    await deleteChip('hopeful')

    expect(await db.chips.get('hopeful')).toBeUndefined()
  })

  it('leaves the entries that other chips belong to untouched', async () => {
    await setChipArchived('hopeful', true)
    await db.moodEntries.add({ emotions: [{ emotion: 'happy', intensity: 5 }], createdAt: MOVED })

    await deleteChip('hopeful')

    expect(await db.moodEntries.count()).toBe(1)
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

    expect([...(await chipsInUse())].sort()).toEqual(['calm', 'sad'])
  })

  it('finds the emotions of thought records, and the ones re-rated in their challenge', async () => {
    await db.thoughtRecords.add({
      ...thought,
      emotions: [{ emotion: 'anxious', intensity: 7 }],
      challenge: { balanced: 'ok', belief: 3, emotions: [{ emotion: 'lonely', intensity: 2 }] },
    })

    expect([...(await chipsInUse())].sort()).toEqual(['anxious', 'lonely'])
  })

  it('counts a damaged mood entry or thought record that still names the emotion', async () => {
    await db.table('moodEntries').add({ createdAt: 'x', emotions: [{ emotion: 'tired' }] })
    await db.table('thoughtRecords').add({ emotions: [{ emotion: 'angry', intensity: 'high' }] })

    expect([...(await chipsInUse())].sort()).toEqual(['angry', 'tired'])
  })

  it('ignores a rating that has no emotion name, and anything that is not a list', async () => {
    await db.table('moodEntries').add({ emotions: [{ intensity: 3 }, 7, null] })
    await db.table('thoughtRecords').add({ emotions: 'calm', challenge: { emotions: 5 } })

    expect([...(await chipsInUse())]).toEqual([])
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

  it('does not let a mood entry that names another emotion stop an emotion from being deleted', async () => {
    await setChipArchived('lonely', true)
    await db.table('moodEntries').add({ emotions: [{ emotion: 'sad', intensity: 5 }] })

    await deleteChip('lonely')

    expect(await db.chips.get('lonely')).toBeUndefined()
  })
})
