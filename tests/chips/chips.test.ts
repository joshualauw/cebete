import { afterEach, describe, expect, it } from 'vitest'

import { chipLabel, offeredChips, withoutMissingChips } from '@/chips/choices'
import { defaultChips } from '@/chips/defaults'
import { areChoosable, listChips } from '@/chips/repository'
import { isChip } from '@/chips/validation'
import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'

afterEach(async () => {
  await resetChips()
})

describe('listChips', () => {
  it('lists the chips of one list in the list order, and none of the other list', async () => {
    const exercises = await listChips('exercise')
    const activities = await listChips('activity')

    expect(exercises.map((chip) => chip.id)).toEqual([
      'fullBody',
      'legDay',
      'coreDay',
      'jogging',
      'sport',
    ])
    expect(activities.map((chip) => chip.id)).toEqual([
      'reading',
      'gaming',
      'writing',
      'meditation',
    ])
  })

  it('follows the position, not the id or the label', async () => {
    await db.chips.update('sport', { position: -1 })

    expect((await listChips('exercise')).map((chip) => chip.id)[0]).toBe('sport')
  })

  it('includes hidden chips, so entries that use them can still show their names', async () => {
    await db.chips.update('legDay', { hidden: true })

    expect((await listChips('exercise')).map((chip) => chip.id)).toContain('legDay')
  })

  it('leaves a damaged row out without deleting it', async () => {
    await db.table('chips').add({ id: 'broken', list: 'exercise', label: '', position: 9 })

    expect((await listChips('exercise')).map((chip) => chip.id)).not.toContain('broken')
    expect(await db.chips.get('broken')).toBeDefined()
  })
})

describe('areChoosable', () => {
  it('accepts active chips of the right list', async () => {
    expect(await areChoosable('exercise', ['legDay', 'sport'], [])).toBe(true)
    expect(await areChoosable('activity', ['gaming'], [])).toBe(true)
  })

  it('refuses an id that is not a chip at all', async () => {
    expect(await areChoosable('exercise', ['legDay', 'yoga'], [])).toBe(false)
  })

  it('refuses a chip of the other list', async () => {
    expect(await areChoosable('exercise', ['reading'], [])).toBe(false)
    expect(await areChoosable('activity', ['legDay'], [])).toBe(false)
  })

  it('refuses a hidden chip, unless the entry already uses it', async () => {
    await db.chips.update('sport', { hidden: true })

    expect(await areChoosable('exercise', ['sport'], [])).toBe(false)
    expect(await areChoosable('exercise', ['sport'], ['legDay'])).toBe(false)
    expect(await areChoosable('exercise', ['sport'], ['sport'])).toBe(true)
  })

  it('refuses a row that is not a well-formed chip', async () => {
    await db.table('chips').add({ id: 'odd', list: 'exercise', label: 'Odd', hidden: false })

    expect(await areChoosable('exercise', ['odd'], [])).toBe(false)
  })
})

describe('offeredChips', () => {
  const chips = [
    { id: 'a', list: 'exercise', label: 'A', position: 0, hidden: false },
    { id: 'b', list: 'exercise', label: 'B', position: 1, hidden: true },
    { id: 'c', list: 'exercise', label: 'C', position: 2, hidden: true },
    { id: 'd', list: 'exercise', label: 'D', position: 3, hidden: false },
  ] as const

  it('offers the active chips, in order, and no hidden one when none is in use', () => {
    expect(offeredChips(chips, []).map((chip) => chip.id)).toEqual(['a', 'd'])
  })

  it('also offers a hidden chip the entry already uses, in its place in the list', () => {
    expect(offeredChips(chips, ['c']).map((chip) => chip.id)).toEqual(['a', 'c', 'd'])
  })
})

describe('chipLabel', () => {
  it('gives the current label of a chip, hidden or not', () => {
    const chips = [
      { id: 'a', list: 'exercise', label: 'Alpha', position: 0, hidden: false },
      { id: 'b', list: 'exercise', label: 'Beta', position: 1, hidden: true },
    ] as const

    expect(chipLabel(chips, 'a')).toBe('Alpha')
    expect(chipLabel(chips, 'b')).toBe('Beta')
  })

  it('falls back to the stored id for a chip that is missing', () => {
    expect(chipLabel([], 'legDay')).toBe('legDay')
  })
})

describe('isChip', () => {
  it('accepts every default chip', () => {
    expect(defaultChips().every(isChip)).toBe(true)
  })

  it.each([
    ['nothing', undefined],
    [
      'a list that does not exist',
      { id: 'a', list: 'mood', label: 'A', position: 0, hidden: false },
    ],
    ['a blank id', { id: ' ', list: 'exercise', label: 'A', position: 0, hidden: false }],
    ['a blank label', { id: 'a', list: 'exercise', label: ' ', position: 0, hidden: false }],
    [
      'a position that is not a number',
      { id: 'a', list: 'exercise', label: 'A', position: '1', hidden: false },
    ],
    ['no hidden flag', { id: 'a', list: 'exercise', label: 'A', position: 0 }],
  ])('refuses %s', (_label, value) => {
    expect(isChip(value)).toBe(false)
  })
})

describe('withoutMissingChips', () => {
  const chips = [
    { id: 'a', list: 'exercise', label: 'A', position: 0, hidden: false },
    { id: 'b', list: 'exercise', label: 'B', position: 1, hidden: true },
  ] as const

  it('keeps the chosen ids that still exist, hidden or not, in the order chosen', () => {
    expect(withoutMissingChips(['b', 'a'], chips, [])).toEqual(['b', 'a'])
  })

  it('drops an id that no longer exists', () => {
    expect(withoutMissingChips(['a', 'gone', 'b'], chips, [])).toEqual(['a', 'b'])
  })

  it('keeps an id the entry being edited holds, even when it no longer exists', () => {
    expect(withoutMissingChips(['gone', 'other'], chips, ['gone'])).toEqual(['gone'])
  })

  it('drops nothing while the chips are still loading', () => {
    expect(withoutMissingChips(['a', 'gone'], undefined, [])).toEqual(['a', 'gone'])
  })

  it('gives back nothing for nothing chosen', () => {
    expect(withoutMissingChips([], chips, [])).toEqual([])
  })
})
