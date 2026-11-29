import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { toDateTimeFieldValue } from '@/mood/format'
import { addSleepEntry } from '@/sleep/repository'
import SleepForm from '@/sleep/SleepForm'
import { renderWithProviders } from '@tests/helpers/render'

// A moment well in the past, with seconds and milliseconds the date fields cannot show.
const OPENED_AT = new Date(2026, 5, 10, 14, 35, 42, 123).getTime()
const SAVED_AT = OPENED_AT + 5 * 60_000 + 456
const LAST_NIGHT_BED = new Date(2026, 5, 9, 23, 0).getTime()

beforeEach(async () => {
  await db.sleepEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function field(label: string): HTMLInputElement {
  const found = screen.getByLabelText(label)

  if (!(found instanceof HTMLInputElement)) {
    throw new Error(`${label} is not an input`)
  }

  return found
}

function noteField(): HTMLTextAreaElement {
  const found = screen.getByRole('textbox', { name: /note/i })

  if (!(found instanceof HTMLTextAreaElement)) {
    throw new Error('The note is not a text area')
  }

  return found
}

function setTime(label: string, value: string): void {
  fireEvent.change(field(label), { target: { value } })
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('SleepForm: when it opens', () => {
  it('is titled New entry and moves focus into itself', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    const title = screen.getByRole('heading', { name: 'New entry' })

    expect(title).toHaveFocus()
  })

  it('starts with wake-up at the current moment and bed time at last night', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    expect(field('Woke up')).toHaveValue(toDateTimeFieldValue(OPENED_AT))
    expect(field('Went to bed')).toHaveValue(toDateTimeFieldValue(LAST_NIGHT_BED))
  })

  it('shows the time asleep from the two times, and it is never typed', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    expect(screen.getByText('Time asleep: 15 h 35 min')).toBeInTheDocument()
    expect(screen.queryByLabelText(/time asleep/i)).not.toBeInTheDocument()
  })

  it('has an empty optional note with a length counter', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    expect(noteField()).toHaveValue('')
    expect(screen.getByText('0/500')).toBeInTheDocument()

    fireEvent.change(noteField(), { target: { value: 'woke twice' } })

    expect(screen.getByText('10/500')).toBeInTheDocument()
  })
})

describe('SleepForm: the time asleep follows the times', () => {
  it('updates when either time changes', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    setTime('Went to bed', '2026-06-10T00:05')
    expect(screen.getByText('Time asleep: 14 h 30 min')).toBeInTheDocument()

    setTime('Woke up', '2026-06-10T08:05')
    expect(screen.getByText('Time asleep: 8 h')).toBeInTheDocument()
  })

  it('asks for a wake-up after the bed time instead of showing a length', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    setTime('Woke up', '2026-06-09T20:00')

    expect(screen.queryByText(/^Time asleep:/)).not.toBeInTheDocument()
    expect(screen.getByText(/choose a wake-up time after your bed time/i)).toBeInTheDocument()
  })

  it('asks again when a time is cleared', () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    setTime('Went to bed', '')

    expect(screen.getByText(/choose a wake-up time after your bed time/i)).toBeInTheDocument()
  })
})

describe('SleepForm: saving', () => {
  it('saves with last night as bed time and the exact moment of saving as wake-up when left alone', async () => {
    const onDone = vi.fn()
    const onSaved = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} onSaved={onSaved} />)
    vi.spyOn(Date, 'now').mockReturnValue(SAVED_AT)
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(onSaved).toHaveBeenCalledOnce()
    const stored = await db.sleepEntries.toArray()

    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ bedTime: LAST_NIGHT_BED, wakeTime: SAVED_AT })
    expect(Object.keys(stored[0] ?? {}).sort()).toEqual(['bedTime', 'id', 'wakeTime'])
  })

  it('saves the times the user chose, to the minute, with the note', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    setTime('Went to bed', '2026-06-10T00:15')
    setTime('Woke up', '2026-06-10T07:45')
    fireEvent.change(noteField(), { target: { value: '  slept well  ' } })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    const stored = await db.sleepEntries.toArray()

    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      bedTime: new Date(2026, 5, 10, 0, 15).getTime(),
      wakeTime: new Date(2026, 5, 10, 7, 45).getTime(),
      note: 'slept well',
    })
  })

  it('saves without a note when the note is left blank', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    fireEvent.change(noteField(), { target: { value: '   ' } })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    const [stored] = await db.sleepEntries.toArray()

    expect(stored && 'note' in stored).toBe(false)
  })

  it('turns the buttons off while saving, so two taps make one entry', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    save()

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.sleepEntries.count()).toBe(1)
  })

  it('closes without saving anything when the user cancels', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
    expect(await db.sleepEntries.count()).toBe(0)
  })
})

describe('SleepForm: when the times break a rule', () => {
  async function expectRefused(message: string, onDone: () => void): Promise<void> {
    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent(message)
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.sleepEntries.count()).toBe(0)
  }

  it('explains a wake-up that is not after the bed time, and saves nothing', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    setTime('Went to bed', '2026-06-10T09:00')
    setTime('Woke up', '2026-06-10T08:00')
    save()

    await expectRefused('The wake-up time must be after the bed time.', onDone)
  })

  it('explains a wake-up in the future, and saves nothing', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    setTime('Went to bed', '2026-06-10T22:00')
    setTime('Woke up', '2026-06-11T09:00')
    save()

    await expectRefused('The wake-up time cannot be in the future.', onDone)
  })

  it('explains an entry longer than 24 hours, and saves nothing', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    setTime('Went to bed', '2026-06-08T09:00')
    setTime('Woke up', '2026-06-10T14:00')
    save()

    await expectRefused('One entry can cover at most 24 hours.', onDone)
  })

  it('explains an entry that overlaps another, and saves nothing more', async () => {
    await addSleepEntry({
      bedTime: new Date(2026, 5, 10, 1, 0).getTime(),
      wakeTime: new Date(2026, 5, 10, 8, 0).getTime(),
    })
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    save()

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent(/overlaps another sleep entry/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.sleepEntries.count()).toBe(1)
  })

  it('keeps everything typed, so the user can fix it and try again', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm onDone={onDone} />)
    setTime('Went to bed', '2026-06-10T09:00')
    setTime('Woke up', '2026-06-10T08:00')
    fireEvent.change(noteField(), { target: { value: 'a long night' } })
    save()
    await screen.findByRole('alert')

    expect(field('Went to bed')).toHaveValue('2026-06-10T09:00')
    expect(field('Woke up')).toHaveValue('2026-06-10T08:00')
    expect(noteField()).toHaveValue('a long night')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

    setTime('Went to bed', '2026-06-10T00:00')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.sleepEntries.count()).toBe(1)
  })
})
