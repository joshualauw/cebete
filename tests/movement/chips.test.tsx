import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import MovementForm from '@/movement/MovementForm'
import MovementList from '@/movement/MovementList'
import { addMovementEntry, updateMovementEntry } from '@/movement/repository'
import { InvalidMovementEntryError } from '@/movement/validation'
import { resetChips } from '@tests/helpers/chips'
import { renderWithChips, renderWithProviders } from '@tests/helpers/render'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await db.movementEntries.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetChips()
})

function offered(): string[] {
  const picker = within(screen.getByRole('group', { name: /what did you do/i }))

  return picker.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent ?? '')
}

describe('saving a movement entry against the chips', () => {
  it('refuses an exercise that is not a chip, and saves nothing', async () => {
    await expect(addMovementEntry({ movedAt: MOVED, exercises: ['yoga'] })).rejects.toThrow(
      new InvalidMovementEntryError('exercises', 'Choose exercises from the list.'),
    )

    expect(await db.movementEntries.count()).toBe(0)
  })

  it('refuses a chip of the activity list', async () => {
    await expect(addMovementEntry({ movedAt: MOVED, exercises: ['reading'] })).rejects.toThrow(
      InvalidMovementEntryError,
    )
  })

  it('refuses a hidden chip on a new entry', async () => {
    await db.chips.update('sport', { hidden: true })

    await expect(addMovementEntry({ movedAt: MOVED, exercises: ['sport'] })).rejects.toThrow(
      InvalidMovementEntryError,
    )
    expect(await db.movementEntries.count()).toBe(0)
  })

  it('accepts a chip the user added themselves', async () => {
    await db.chips.add({ id: 'yoga', list: 'exercise', label: 'Yoga', position: 5, hidden: false })

    const saved = await addMovementEntry({ movedAt: MOVED, exercises: ['yoga'] })

    expect(saved.exercises).toEqual(['yoga'])
  })

  it('lets an entry keep a chip that was hidden after it was saved', async () => {
    const saved = await addMovementEntry({ movedAt: MOVED, exercises: ['sport', 'legDay'] })
    await db.chips.update('sport', { hidden: true })

    const updated = await updateMovementEntry(saved.id, {
      movedAt: MOVED,
      exercises: ['sport', 'legDay'],
      note: 'felt good',
    })

    expect(updated.exercises).toEqual(['sport', 'legDay'])
  })

  it('does not let an edit add a different hidden chip', async () => {
    const saved = await addMovementEntry({ movedAt: MOVED, exercises: ['legDay'] })
    await db.chips.update('sport', { hidden: true })

    await expect(
      updateMovementEntry(saved.id, { movedAt: MOVED, exercises: ['legDay', 'sport'] }),
    ).rejects.toThrow(InvalidMovementEntryError)
    expect((await db.movementEntries.get(saved.id))?.exercises).toEqual(['legDay'])
  })

  it('does not let an edit use an exercise that is not a chip', async () => {
    const saved = await addMovementEntry({ movedAt: MOVED, exercises: ['legDay'] })

    await expect(
      updateMovementEntry(saved.id, { movedAt: MOVED, exercises: ['yoga'] }),
    ).rejects.toThrow(InvalidMovementEntryError)
  })
})

describe('what the movement form offers', () => {
  it('offers the active chips in the list order, and follows a renamed chip', async () => {
    await db.chips.update('legDay', { label: 'Squat day' })

    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    expect(offered()).toEqual(['Full body', 'Squat day', 'Core day', 'Jogging', 'Sport'])
  })

  it('does not offer a hidden chip when adding', async () => {
    await db.chips.update('jogging', { hidden: true })

    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    expect(offered()).toEqual(['Full body', 'Leg day', 'Core day', 'Sport'])
  })

  it('offers a chip the user added, where its position puts it', async () => {
    await db.chips.add({
      id: 'yoga',
      list: 'exercise',
      label: 'Yoga',
      position: 1.5,
      hidden: false,
    })

    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    expect(offered()).toEqual(['Full body', 'Leg day', 'Yoga', 'Core day', 'Jogging', 'Sport'])
  })

  it('shows a hidden chip an entry already uses, chosen, when editing, and lets it stay', async () => {
    const saved = await addMovementEntry({ movedAt: MOVED, exercises: ['sport'] })
    await db.chips.update('sport', { hidden: true })

    await renderWithChips(<MovementForm entry={saved} onDone={() => undefined} />, 'checkbox')

    expect(offered()).toContain('Sport')
    expect(screen.getByRole('checkbox', { name: 'Sport' })).toBeChecked()

    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'still fine' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect(await db.movementEntries.get(saved.id)).toMatchObject({
        exercises: ['sport'],
        note: 'still fine',
      })
    })
  })

  it('says so calmly when the chips cannot be read, and keeps Save off', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.chips, 'where').mockImplementation(() => {
      throw new Error('storage failed')
    })

    renderWithProviders(<MovementForm onDone={() => undefined} />)

    expect(await screen.findByRole('status')).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})

describe('what the movement list shows', () => {
  it('shows the current label of a renamed chip on a past entry', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['legDay', 'coreDay'] })
    await db.chips.update('legDay', { label: 'Squat day' })

    renderWithProviders(<MovementList />)

    expect(await screen.findByText('Squat day and Core day')).toBeInTheDocument()
  })

  it('still shows a chip that was hidden', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })
    await db.chips.update('sport', { hidden: true })

    renderWithProviders(<MovementList />)

    expect(await screen.findByText('Sport')).toBeInTheDocument()
  })

  it('follows a rename that happens while it is open', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['jogging'] })
    renderWithProviders(<MovementList />)
    await screen.findByText('Jogging')

    await db.chips.update('jogging', { label: 'Running' })

    expect(await screen.findByText('Running')).toBeInTheDocument()
  })
})
