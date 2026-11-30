import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { addChip, moveChip, renameChip, setChipArchived } from '@/chips/changes'
import { defaultChips } from '@/chips/defaults'
import { listChips } from '@/chips/repository'
import { ChipNotFoundError, InvalidChipError, MAX_CHIPS_PER_LIST } from '@/chips/rules'
import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'

beforeEach(async () => {
  await resetChips()
})

afterEach(async () => {
  await resetChips()
})

async function ids(list: 'exercise' | 'activity'): Promise<string[]> {
  return (await listChips(list)).map((chip) => chip.id)
}

describe('addChip', () => {
  it('adds a chip at the end of its list, active, with an id of its own', async () => {
    const chip = await addChip('exercise', '  Yoga ')

    expect(chip).toMatchObject({ list: 'exercise', label: 'Yoga', position: 5, hidden: false })
    expect(chip.id).not.toBe('')
    expect((await ids('exercise')).at(-1)).toBe(chip.id)
    expect(await db.chips.get(chip.id)).toEqual(chip)
  })

  it('gives each new chip a different id', async () => {
    const first = await addChip('activity', 'Knitting')
    const second = await addChip('activity', 'Cooking')

    expect(first.id).not.toBe(second.id)
    expect(second.position).toBe(first.position + 1)
  })

  it('adds after an archived chip, so an archived chip never ends up behind the new one', async () => {
    await db.chips.update('sport', { hidden: true })

    const chip = await addChip('exercise', 'Yoga')

    expect(chip.position).toBe(5)
  })

  it('does not touch the other list', async () => {
    await addChip('exercise', 'Yoga')

    expect(await ids('activity')).toEqual(['reading', 'gaming', 'writing', 'meditation'])
  })

  it.each([
    ['a blank name', '   ', 'Type a name for the chip.'],
    ['a name that is too long', 'x'.repeat(25), 'A name can be at most 24 characters.'],
    ['the name of another chip', 'leg DAY', 'There is already a chip with that name.'],
  ])('refuses %s, and adds nothing', async (_label, name, message) => {
    await expect(addChip('exercise', name)).rejects.toThrow(new InvalidChipError('label', message))

    expect(await db.chips.count()).toBe(defaultChips().length)
  })

  it('refuses the name of an archived chip', async () => {
    await db.chips.update('sport', { hidden: true })

    await expect(addChip('exercise', 'sport')).rejects.toThrow(InvalidChipError)
  })

  it('allows 30 chips in a list, archived ones included, and refuses the 31st', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: MAX_CHIPS_PER_LIST - 5 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'exercise' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: index % 2 === 0,
      })),
    )

    expect(await db.chips.where('list').equals('exercise').count()).toBe(MAX_CHIPS_PER_LIST)
    await expect(addChip('exercise', 'One too many')).rejects.toThrow(
      'A list can hold at most 30 chips, archived ones included.',
    )
    expect((await addChip('activity', 'Knitting')).list).toBe('activity')
  })
})

describe('renameChip', () => {
  it('changes the name and keeps the id, the list, the place and the archived state', async () => {
    await renameChip('legDay', '  Squat day ')

    expect(await db.chips.get('legDay')).toEqual({
      id: 'legDay',
      list: 'exercise',
      label: 'Squat day',
      position: 1,
      hidden: false,
    })
  })

  it('lets a chip keep its own name, or change only its case', async () => {
    await renameChip('legDay', 'Leg day')
    await renameChip('legDay', 'LEG DAY')

    expect((await db.chips.get('legDay'))?.label).toBe('LEG DAY')
  })

  it('refuses the name of another chip, archived or not, and changes nothing', async () => {
    await db.chips.update('sport', { hidden: true })

    await expect(renameChip('legDay', 'sport')).rejects.toThrow(InvalidChipError)
    await expect(renameChip('legDay', 'Core day')).rejects.toThrow(InvalidChipError)
    expect((await db.chips.get('legDay'))?.label).toBe('Leg day')
  })

  it('refuses a blank name and a name that is too long', async () => {
    await expect(renameChip('legDay', ' ')).rejects.toThrow('Type a name for the chip.')
    await expect(renameChip('legDay', 'x'.repeat(25))).rejects.toThrow(InvalidChipError)
  })

  it('reports a chip that is gone', async () => {
    await expect(renameChip('nothing-here', 'Yoga')).rejects.toThrow(ChipNotFoundError)
  })
})

describe('moveChip', () => {
  it('moves a chip down and up by one place', async () => {
    await moveChip('fullBody', 'down')

    expect(await ids('exercise')).toEqual(['legDay', 'fullBody', 'coreDay', 'jogging', 'sport'])

    await moveChip('fullBody', 'up')

    expect(await ids('exercise')).toEqual(['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'])
  })

  it('does nothing past either end of the list', async () => {
    await moveChip('fullBody', 'up')
    await moveChip('sport', 'down')

    expect(await ids('exercise')).toEqual(['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'])
  })

  it('swaps with the next active chip, and leaves an archived chip in between where it was', async () => {
    await db.chips.update('legDay', { hidden: true })

    await moveChip('fullBody', 'down')

    expect(await ids('exercise')).toEqual(['coreDay', 'legDay', 'fullBody', 'jogging', 'sport'])
    expect(
      (await listChips('exercise')).filter((chip) => !chip.hidden).map((chip) => chip.id),
    ).toEqual(['coreDay', 'fullBody', 'jogging', 'sport'])
  })

  it('does nothing for an archived chip', async () => {
    await db.chips.update('legDay', { hidden: true })

    await moveChip('legDay', 'down')

    expect(await ids('exercise')).toEqual(['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'])
  })

  it('keeps the order when two chips share a position, by writing the places out again', async () => {
    await db.chips.update('coreDay', { position: 1 })

    await moveChip('jogging', 'up')

    // On a tie the list falls back to the id, so Core day sits before Leg day, and Jogging swaps
    // with Leg day.
    expect(await ids('exercise')).toEqual(['fullBody', 'coreDay', 'jogging', 'legDay', 'sport'])
    expect(new Set((await listChips('exercise')).map((chip) => chip.position)).size).toBe(5)
  })

  it('moves only chips of its own list', async () => {
    await moveChip('reading', 'down')

    expect(await ids('activity')).toEqual(['gaming', 'reading', 'writing', 'meditation'])
    expect(await ids('exercise')).toEqual(['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'])
  })

  it('reports a chip that is gone', async () => {
    await expect(moveChip('nothing-here', 'up')).rejects.toThrow(ChipNotFoundError)
  })
})

describe('setChipArchived', () => {
  it('archives a chip and unarchives it, keeping its name, id and place', async () => {
    await setChipArchived('jogging', true)

    expect(await db.chips.get('jogging')).toMatchObject({
      label: 'Jogging',
      position: 3,
      hidden: true,
    })

    await setChipArchived('jogging', false)

    expect(await db.chips.get('jogging')).toMatchObject({ label: 'Jogging', hidden: false })
    expect(await ids('exercise')).toEqual(['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'])
  })

  it('refuses to archive the last active chip, and changes nothing', async () => {
    await db.chips.bulkUpdate(
      ['fullBody', 'legDay', 'coreDay', 'jogging'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )

    await expect(setChipArchived('sport', true)).rejects.toThrow(
      new InvalidChipError(
        'chip',
        'Keep at least one chip active, so there is always something to choose.',
      ),
    )
    expect((await db.chips.get('sport'))?.hidden).toBe(false)
  })

  it('judges each list on its own: the other list can still lose a chip', async () => {
    await db.chips.bulkUpdate(
      ['reading', 'gaming', 'writing'].map((key) => ({ key, changes: { hidden: true } })),
    )

    await setChipArchived('sport', true)

    expect((await db.chips.get('sport'))?.hidden).toBe(true)
  })

  it('unarchives a chip even when no other chip is active', async () => {
    await db.chips.update('sport', { hidden: true })

    await expect(setChipArchived('sport', false)).resolves.toBeUndefined()
  })

  it('reports a chip that is gone', async () => {
    await expect(setChipArchived('nothing-here', true)).rejects.toThrow(ChipNotFoundError)
  })
})
