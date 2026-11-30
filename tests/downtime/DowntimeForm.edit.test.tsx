import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import DowntimeForm from '@/downtime/DowntimeForm'
import { addDowntimeEntry, deleteDowntimeEntry } from '@/downtime/repository'
import type { DowntimeEntry } from '@/downtime/types'
import { renderWithChips } from '@tests/helpers/render'

// A time with seconds and milliseconds the date field cannot show.
const DONE_AT = new Date(2026, 0, 4, 18, 45, 12, 345).getTime()

let saved: DowntimeEntry

beforeEach(async () => {
  await db.downtimeEntries.clear()
  saved = await addDowntimeEntry({
    doneAt: DONE_AT,
    activity: 'reading',
    minutes: 40,
    note: 'a good chapter',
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

describe('DowntimeForm: editing', () => {
  it('is titled Edit entry and starts from the saved values', async () => {
    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Reading' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Gaming' })).not.toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Minutes' })).toHaveValue('40')
    expect(screen.getByLabelText('Date and time')).toHaveValue('2026-01-04T18:45')
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('a good chapter')
  })

  it('keeps the id and the exact time, to the millisecond, when only the minutes change', async () => {
    const onDone = vi.fn()

    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value: '55' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.downtimeEntries.toArray()).toEqual([
      { id: saved.id, doneAt: DONE_AT, activity: 'reading', minutes: 55, note: 'a good chapter' },
    ])
  })

  it('changes the activity', async () => {
    const onDone = vi.fn()

    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    fireEvent.click(screen.getByRole('radio', { name: 'Writing' }))
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.downtimeEntries.toArray())[0]?.activity).toBe('writing')
  })

  it('removes the note when it is cleared', async () => {
    const onDone = vi.fn()

    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value: '  ' } })
    await save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.downtimeEntries.toArray()).toEqual([
      { id: saved.id, doneAt: DONE_AT, activity: 'reading', minutes: 40 },
    ])
  })
})

describe('DowntimeForm: editing an entry that was deleted meanwhile', () => {
  it('says so, never recreates it, and offers only Cancel', async () => {
    const onDone = vi.fn()

    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    await deleteDowntimeEntry(saved.id)
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'too late' },
    })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer exists/i)
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Date and time')).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Minutes' })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: /note/i })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Reading' })).toBeDisabled()
    expect(await db.downtimeEntries.count()).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
  })
})
