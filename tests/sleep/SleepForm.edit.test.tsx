import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { addSleepEntry, deleteSleepEntry } from '@/sleep/repository'
import SleepForm from '@/sleep/SleepForm'
import type { SleepEntry } from '@/sleep/types'
import { renderWithProviders } from '@tests/helpers/render'

// Times with seconds and milliseconds the date fields cannot show.
const BED = new Date(2026, 0, 4, 22, 45, 12, 345).getTime()
const WAKE = new Date(2026, 0, 5, 6, 15, 40, 678).getTime()

let saved: SleepEntry

beforeEach(async () => {
  await db.sleepEntries.clear()
  saved = await addSleepEntry({ bedTime: BED, wakeTime: WAKE, note: 'quiet night' })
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

async function save(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('SleepForm: editing', () => {
  it('is titled Edit entry and starts from the saved values', () => {
    renderWithProviders(<SleepForm entry={saved} onDone={() => undefined} />)

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(field('Went to bed')).toHaveValue('2026-01-04T22:45')
    expect(field('Woke up')).toHaveValue('2026-01-05T06:15')
    expect(noteField()).toHaveValue('quiet night')
    expect(screen.getByText('Time asleep: 7 h 30 min')).toBeInTheDocument()
  })

  it('keeps the exact times, to the millisecond, when only the note is changed', async () => {
    const onDone = vi.fn()
    const onSaved = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} onSaved={onSaved} />)
    fireEvent.change(noteField(), { target: { value: 'woke twice' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(onSaved).toHaveBeenCalledOnce()
    expect(await db.sleepEntries.toArray()).toEqual([
      { id: saved.id, bedTime: BED, wakeTime: WAKE, note: 'woke twice' },
    ])
  })

  it('saves new times and keeps the entry identity', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    fireEvent.change(field('Went to bed'), { target: { value: '2026-01-04T23:30' } })
    fireEvent.change(field('Woke up'), { target: { value: '2026-01-05T07:00' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.sleepEntries.toArray()).toEqual([
      {
        id: saved.id,
        bedTime: new Date(2026, 0, 4, 23, 30).getTime(),
        wakeTime: new Date(2026, 0, 5, 7, 0).getTime(),
        note: 'quiet night',
      },
    ])
  })

  it('removes the note when it is cleared', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    fireEvent.change(noteField(), { target: { value: '   ' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.sleepEntries.toArray()).toEqual([
      { id: saved.id, bedTime: BED, wakeTime: WAKE },
    ])
  })

  it('does not count the entry itself as an overlap, so a time can simply be nudged', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    fireEvent.change(field('Went to bed'), { target: { value: '2026-01-04T22:30' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
  })

  it('explains an edit that breaks a rule, keeps what was typed and the old values', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    fireEvent.change(field('Woke up'), { target: { value: '2026-01-04T20:00' } })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The wake-up time must be after the bed time.',
    )
    expect(field('Woke up')).toHaveValue('2026-01-04T20:00')
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.sleepEntries.toArray()).toEqual([
      { id: saved.id, bedTime: BED, wakeTime: WAKE, note: 'quiet night' },
    ])
  })

  it('refuses an edit that runs into another entry, and keeps the old values', async () => {
    await addSleepEntry({
      bedTime: new Date(2026, 0, 5, 23, 0).getTime(),
      wakeTime: new Date(2026, 0, 6, 7, 0).getTime(),
    })
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    fireEvent.change(field('Woke up'), { target: { value: '2026-01-06T01:00' } })
    fireEvent.change(field('Went to bed'), { target: { value: '2026-01-05T22:00' } })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/overlaps another sleep entry/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.sleepEntries.get(saved.id)).toEqual({
      id: saved.id,
      bedTime: BED,
      wakeTime: WAKE,
      note: 'quiet night',
    })
  })
})

describe('SleepForm: editing an entry that was deleted meanwhile', () => {
  it('says so, never recreates it, and offers only Cancel', async () => {
    const onDone = vi.fn()

    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    await deleteSleepEntry(saved.id)
    fireEvent.change(noteField(), { target: { value: 'too late' } })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer exists/i)
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()
    expect(field('Went to bed')).toBeDisabled()
    expect(field('Woke up')).toBeDisabled()
    expect(noteField()).toBeDisabled()
    expect(await db.sleepEntries.count()).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
  })
})
