import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { addChip, moveChip, renameChip, setChipArchived } from '@/chips/changes'
import { listChips } from '@/chips/repository'
import { ChipNotFoundError, InvalidChipError, MAX_CHIPS_PER_LIST } from '@/chips/rules'
import { db } from '@/db/db'
import { resetToFiveEmotions } from '@tests/helpers/chips'

beforeEach(async () => {
  await resetToFiveEmotions()
})

afterEach(async () => {
  await resetToFiveEmotions()
})

async function ids(list: 'emotion'): Promise<string[]> {
  return (await listChips(list)).map((chip) => chip.id)
}

describe('addChip', () => {
  it('adds a chip at the end of its list, active, with an id of its own', async () => {
    const chip = await addChip('emotion', '  Yoga ')

    expect(chip).toMatchObject({ list: 'emotion', label: 'Yoga', position: 5, hidden: false })
    expect(chip.id).not.toBe('')
    expect((await ids('emotion')).at(-1)).toBe(chip.id)
    expect(await db.chips.get(chip.id)).toEqual(chip)
  })

  it('gives each new chip a different id', async () => {
    const first = await addChip('emotion', 'Wistful')
    const second = await addChip('emotion', 'Weary')

    expect(first.id).not.toBe(second.id)
    expect(second.position).toBe(first.position + 1)
  })

  it('adds after an archived chip, so an archived chip never ends up behind the new one', async () => {
    await db.chips.update('content', { hidden: true })

    const chip = await addChip('emotion', 'Yoga')

    expect(chip.position).toBe(5)
  })

  it.each([
    ['a blank name', '   ', 'Type a name for the chip.'],
    ['a name that is too long', 'x'.repeat(25), 'A name can be at most 24 characters.'],
    ['the name of another chip', 'hAPPy', 'There is already a chip with that name.'],
  ])('refuses %s, and adds nothing', async (_label, name, message) => {
    await expect(addChip('emotion', name)).rejects.toThrow(new InvalidChipError('label', message))

    expect(await db.chips.count()).toBe(5)
  })

  it('refuses the name of an archived chip', async () => {
    await db.chips.update('content', { hidden: true })

    await expect(addChip('emotion', 'content')).rejects.toThrow(InvalidChipError)
  })

  it('allows 30 chips in a list, archived ones included, and refuses the 31st', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: MAX_CHIPS_PER_LIST - 5 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'emotion' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: index % 2 === 0,
      })),
    )

    expect(await db.chips.where('list').equals('emotion').count()).toBe(MAX_CHIPS_PER_LIST)
    await expect(addChip('emotion', 'One too many')).rejects.toThrow(
      'A list can hold at most 30 chips, archived ones included.',
    )
  })
})

describe('renameChip', () => {
  it('changes the name and keeps the id, the list, the place and the archived state', async () => {
    await renameChip('happy', '  Squat day ')

    expect(await db.chips.get('happy')).toEqual({
      id: 'happy',
      list: 'emotion',
      label: 'Squat day',
      position: 1,
      hidden: false,
    })
  })

  it('lets a chip keep its own name, or change only its case', async () => {
    await renameChip('happy', 'Happy')
    await renameChip('happy', 'HAPPY')

    expect((await db.chips.get('happy'))?.label).toBe('HAPPY')
  })

  it('refuses the name of another chip, archived or not, and changes nothing', async () => {
    await db.chips.update('content', { hidden: true })

    await expect(renameChip('happy', 'content')).rejects.toThrow(InvalidChipError)
    await expect(renameChip('happy', 'Grateful')).rejects.toThrow(InvalidChipError)
    expect((await db.chips.get('happy'))?.label).toBe('Happy')
  })

  it('refuses a blank name and a name that is too long', async () => {
    await expect(renameChip('happy', ' ')).rejects.toThrow('Type a name for the chip.')
    await expect(renameChip('happy', 'x'.repeat(25))).rejects.toThrow(InvalidChipError)
  })

  it('reports a chip that is gone', async () => {
    await expect(renameChip('nothing-here', 'Yoga')).rejects.toThrow(ChipNotFoundError)
  })
})

describe('moveChip', () => {
  it('moves a chip down and up by one place', async () => {
    await moveChip('calm', 'down')

    expect(await ids('emotion')).toEqual(['happy', 'calm', 'grateful', 'hopeful', 'content'])

    await moveChip('calm', 'up')

    expect(await ids('emotion')).toEqual(['calm', 'happy', 'grateful', 'hopeful', 'content'])
  })

  it('does nothing past either end of the list', async () => {
    await moveChip('calm', 'up')
    await moveChip('content', 'down')

    expect(await ids('emotion')).toEqual(['calm', 'happy', 'grateful', 'hopeful', 'content'])
  })

  it('swaps with the next active chip, and leaves an archived chip in between where it was', async () => {
    await db.chips.update('happy', { hidden: true })

    await moveChip('calm', 'down')

    expect(await ids('emotion')).toEqual(['grateful', 'happy', 'calm', 'hopeful', 'content'])
    expect(
      (await listChips('emotion')).filter((chip) => !chip.hidden).map((chip) => chip.id),
    ).toEqual(['grateful', 'calm', 'hopeful', 'content'])
  })

  it('does nothing for an archived chip', async () => {
    await db.chips.update('happy', { hidden: true })

    await moveChip('happy', 'down')

    expect(await ids('emotion')).toEqual(['calm', 'happy', 'grateful', 'hopeful', 'content'])
  })

  it('keeps the order when two chips share a position, by writing the places out again', async () => {
    await db.chips.update('grateful', { position: 1 })

    await moveChip('hopeful', 'up')

    // On a tie the list falls back to the id, so Grateful sits before Happy, and Hopeful swaps
    // with Happy.
    expect(await ids('emotion')).toEqual(['calm', 'grateful', 'hopeful', 'happy', 'content'])
    expect(new Set((await listChips('emotion')).map((chip) => chip.position)).size).toBe(5)
  })

  it('reports a chip that is gone', async () => {
    await expect(moveChip('nothing-here', 'up')).rejects.toThrow(ChipNotFoundError)
  })
})

describe('setChipArchived', () => {
  it('archives a chip and unarchives it, keeping its name, id and place', async () => {
    await setChipArchived('hopeful', true)

    expect(await db.chips.get('hopeful')).toMatchObject({
      label: 'Hopeful',
      position: 3,
      hidden: true,
    })

    await setChipArchived('hopeful', false)

    expect(await db.chips.get('hopeful')).toMatchObject({ label: 'Hopeful', hidden: false })
    expect(await ids('emotion')).toEqual(['calm', 'happy', 'grateful', 'hopeful', 'content'])
  })

  it('refuses to archive the last active chip, and changes nothing', async () => {
    await db.chips.bulkUpdate(
      ['calm', 'happy', 'grateful', 'hopeful'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )

    await expect(setChipArchived('content', true)).rejects.toThrow(
      new InvalidChipError(
        'chip',
        'Keep at least one chip active, so there is always something to choose.',
      ),
    )
    expect((await db.chips.get('content'))?.hidden).toBe(false)
  })

  it('unarchives a chip even when no other chip is active', async () => {
    await db.chips.update('content', { hidden: true })

    await expect(setChipArchived('content', false)).resolves.toBeUndefined()
  })

  it('reports a chip that is gone', async () => {
    await expect(setChipArchived('nothing-here', true)).rejects.toThrow(ChipNotFoundError)
  })
})
