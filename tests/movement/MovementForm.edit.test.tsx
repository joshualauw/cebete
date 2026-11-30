import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import MovementForm from '@/movement/MovementForm'
import { addMovementEntry, deleteMovementEntry } from '@/movement/repository'
import type { MovementEntry } from '@/movement/types'
import { renderWithChips } from '@tests/helpers/render'

// A time with seconds and milliseconds the date field cannot show.
const MOVED_AT = new Date(2026, 0, 4, 18, 45, 12, 345).getTime()

let saved: MovementEntry

beforeEach(async () => {
  await db.movementEntries.clear()
  saved = await addMovementEntry({
    movedAt: MOVED_AT,
    exercises: ['legDay'],
    note: 'heavy squats',
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function save(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('MovementForm: editing', () => {
  it('is titled Edit entry and starts from the saved values', async () => {
    await renderWithChips(<MovementForm entry={saved} onDone={() => undefined} />, 'checkbox')

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Leg day' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Sport' })).not.toBeChecked()
    expect(screen.getByLabelText('Date and time')).toHaveValue('2026-01-04T18:45')
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('heavy squats')
  })

  it('keeps the id and the exact time, to the millisecond, when only the exercises change', async () => {
    const onDone = vi.fn()

    await renderWithChips(<MovementForm entry={saved} onDone={onDone} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Core day' }))
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.movementEntries.toArray()).toEqual([
      { id: saved.id, movedAt: MOVED_AT, exercises: ['legDay', 'coreDay'], note: 'heavy squats' },
    ])
  })

  it('removes the note when it is cleared', async () => {
    const onDone = vi.fn()

    await renderWithChips(<MovementForm entry={saved} onDone={onDone} />, 'checkbox')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value: '  ' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.movementEntries.toArray()).toEqual([
      { id: saved.id, movedAt: MOVED_AT, exercises: ['legDay'] },
    ])
  })
})

describe('MovementForm: editing an entry that was deleted meanwhile', () => {
  it('says so, never recreates it, and offers only Cancel', async () => {
    const onDone = vi.fn()

    await renderWithChips(<MovementForm entry={saved} onDone={onDone} />, 'checkbox')
    await deleteMovementEntry(saved.id)
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'too late' },
    })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer exists/i)
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Date and time')).toBeDisabled()
    expect(screen.getByRole('textbox', { name: /note/i })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Leg day' })).toBeDisabled()
    expect(await db.movementEntries.count()).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
  })
})
