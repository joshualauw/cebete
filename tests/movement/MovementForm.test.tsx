import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { toDateTimeFieldValue } from '@/mood/format'
import MovementForm from '@/movement/MovementForm'
import { renderWithChips } from '@tests/helpers/render'

// A moment well in the past, with seconds and milliseconds the date field cannot show.
const OPENED_AT = new Date(2026, 5, 10, 14, 35, 42, 123).getTime()

beforeEach(async () => {
  await db.movementEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function choose(label: string): void {
  fireEvent.click(screen.getByRole('checkbox', { name: label }))
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('MovementForm: adding', () => {
  it('opens titled New entry, with focus inside and the time at the current moment', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    expect(screen.getByRole('heading', { name: 'New entry' })).toHaveFocus()
    expect(screen.getByLabelText('Date and time')).toHaveValue(toDateTimeFieldValue(OPENED_AT))
  })

  it('offers the five exercises as chips', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    const exercises = within(screen.getByRole('group', { name: /what did you do/i }))

    expect(
      exercises.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent),
    ).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging', 'Sport'])
  })

  it('saves the chosen exercises, time and note, stamping an untouched time with the moment of saving', async () => {
    const onDone = vi.fn()
    const onSaved = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} onSaved={onSaved} />, 'checkbox')

    choose('Leg day')
    choose('Core day')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'squats' },
    })
    vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT + 5 * 60_000 + 456)
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(onSaved).toHaveBeenCalledOnce()
    expect(await db.movementEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        movedAt: OPENED_AT + 5 * 60_000 + 456,
        exercises: ['legDay', 'coreDay'],
        note: 'squats',
      },
    ])
  })

  it('saves a time the user changed', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    choose('Jogging')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-09T07:30' },
    })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.movementEntries.toArray())[0]?.movedAt).toBe(
      new Date(2026, 5, 9, 7, 30).getTime(),
    )
  })

  it('takes a chip back when it is tapped again', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    choose('Sport')
    choose('Sport')

    expect(screen.getByRole('checkbox', { name: 'Sport' })).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('stops at three exercises and says so, until one is taken back', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    choose('Full body')
    choose('Leg day')
    choose('Core day')

    expect(screen.getByRole('checkbox', { name: 'Jogging' })).toBeDisabled()
    expect(screen.getByText(/most you can choose/i)).toBeInTheDocument()

    choose('Leg day')

    expect(screen.getByRole('checkbox', { name: 'Jogging' })).toBeEnabled()
  })

  it('cannot be saved with no exercise chosen, and says what to do', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText('Choose what you did to save your entry.')).toBeInTheDocument()
  })

  it('explains a time in the future, keeps what was typed and saves nothing', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    choose('Sport')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-11T09:00' },
    })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The date and time cannot be in the future.',
    )
    expect(screen.getByRole('checkbox', { name: 'Sport' })).toBeChecked()
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.movementEntries.count()).toBe(0)
  })

  it('closes without saving when the user cancels', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    choose('Sport')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
  })
})

describe('MovementForm: when saving fails', () => {
  it('shows a calm message, stays open, keeps what was chosen, and lets the user try again', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.movementEntries, 'add').mockRejectedValueOnce(new Error('storage unavailable'))
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    choose('Jogging')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'wet pavement' },
    })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('checkbox', { name: 'Jogging' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('wet pavement')
    expect(report).toHaveBeenCalled()

    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.movementEntries.count()).toBe(1)
  })
})
