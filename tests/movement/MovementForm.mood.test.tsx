import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { updateMoodEntry } from '@/mood/repository'
import MovementForm from '@/movement/MovementForm'
import { addMovementEntry } from '@/movement/repository'
import type { MovementEntry } from '@/movement/types'
import { saveWithMood } from '@/routine/moodLink'
import { renderWithChips } from '@tests/helpers/render'

const OPENED_AT = new Date(2026, 5, 10, 14, 35, 42, 123).getTime()
const MOVED_AT = new Date(2026, 0, 4, 18, 45, 12, 345).getTime()

beforeEach(async () => {
  await db.movementEntries.clear()
  await db.moodEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function check(label: string): void {
  fireEvent.click(screen.getByRole('checkbox', { name: label }))
}

function typeNote(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value } })
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

async function ready(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
}

describe('MovementForm: logging a mood while adding', () => {
  it('saves the entry and a mood with its time, its note and a source', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    check('Leg day')
    typeNote('heavy squats')
    check('Also log how I feel')
    check('Content')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    const [entry] = await db.movementEntries.toArray()

    expect(entry).toMatchObject({ movedAt: OPENED_AT, exercises: ['legDay'] })
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: [{ emotion: 'content', intensity: 5 }],
        createdAt: OPENED_AT,
        note: 'heavy squats',
        source: { tracker: 'movement', id: entry?.id },
      },
    ])
  })

  it('saves no mood when the box stays unticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    check('Jogging')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.movementEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('cannot be saved with the box ticked and no emotion chosen', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    check('Jogging')
    check('Also log how I feel')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText('Choose how you feel to save your entry.')).toBeInTheDocument()

    check('Happy')

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('saves neither when saving fails, keeps what was chosen, and works on retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.moodEntries, 'add').mockRejectedValueOnce(new Error('storage unavailable'))
    const onDone = vi.fn()
    await renderWithChips(<MovementForm onDone={onDone} />, 'checkbox')

    check('Sport')
    check('Also log how I feel')
    check('Happy')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/i)
    expect(await db.movementEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
    expect(screen.getByRole('checkbox', { name: 'Happy' })).toBeChecked()

    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.movementEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(1)
  })
})

describe('MovementForm: editing an entry that has a mood', () => {
  let saved: MovementEntry

  beforeEach(async () => {
    saved = await saveWithMood({
      tracker: 'movement',
      save: () => addMovementEntry({ movedAt: MOVED_AT, exercises: ['legDay'], note: 'first' }),
      momentOf: (entry) => entry.movedAt,
      mood: { kind: 'create', emotions: [{ emotion: 'tired', intensity: 7 }] },
    })
  })

  it('shows the mood emotions at once and the update box ticked', async () => {
    await renderWithChips(<MovementForm entry={saved} onDone={() => undefined} />, 'checkbox')

    expect(await screen.findByRole('checkbox', { name: 'Tired' })).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Tired intensity' })).toHaveValue('7')
    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).toBeChecked()
  })

  it('copies the new time and note to the mood when the update box is ticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm entry={saved} onDone={onDone} />, 'checkbox')
    await screen.findByRole('checkbox', { name: 'Tired' })
    await ready()

    typeNote('second')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-01-04T19:00' },
    })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      note: 'second',
      createdAt: new Date(2026, 0, 4, 19, 0).getTime(),
      source: { tracker: 'movement', id: saved.id },
    })
  })

  it('leaves the mood own time and note alone when the update box is unticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<MovementForm entry={saved} onDone={onDone} />, 'checkbox')
    await screen.findByRole('checkbox', { name: 'Tired' })
    await ready()

    check("Also update the mood's time and note")
    typeNote('second')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.movementEntries.toArray())[0]).toMatchObject({ note: 'second' })
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      note: 'first',
      createdAt: MOVED_AT,
    })
  })

  it('starts the update box unticked when the mood no longer matches the entry', async () => {
    const [mood] = await db.moodEntries.toArray()

    if (!mood) {
      throw new Error('The mood is missing')
    }
    await updateMoodEntry(mood.id, {
      emotions: mood.emotions,
      note: 'my own words',
      createdAt: mood.createdAt,
    })

    await renderWithChips(<MovementForm entry={saved} onDone={() => undefined} />, 'checkbox')
    await screen.findByRole('checkbox', { name: 'Tired' })

    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).not.toBeChecked()
  })
})

describe('MovementForm: editing an entry that has no mood', () => {
  it('offers the box, so a mood can be added afterwards', async () => {
    const plain = await addMovementEntry({ movedAt: MOVED_AT, exercises: ['sport'], note: 'match' })
    const onDone = vi.fn()
    await renderWithChips(<MovementForm entry={plain} onDone={onDone} />, 'checkbox')
    await ready()

    check('Also log how I feel')
    check('Happy')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: [{ emotion: 'happy', intensity: 5 }],
        createdAt: MOVED_AT,
        note: 'match',
        source: { tracker: 'movement', id: plain.id },
      },
    ])
  })
})
