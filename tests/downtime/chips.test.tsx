import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import DowntimeForm from '@/downtime/DowntimeForm'
import DowntimeList from '@/downtime/DowntimeList'
import { addDowntimeEntry, updateDowntimeEntry } from '@/downtime/repository'
import { InvalidDowntimeEntryError } from '@/downtime/validation'
import { resetChips } from '@tests/helpers/chips'
import { renderWithChips, renderWithProviders } from '@tests/helpers/render'

const DONE = new Date(2026, 5, 10, 21, 0).getTime()

beforeEach(async () => {
  await db.downtimeEntries.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetChips()
})

function offered(): string[] {
  const picker = within(screen.getByRole('group', { name: /what did you do/i }))

  return picker.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent ?? '')
}

describe('saving a downtime entry against the chips', () => {
  it('refuses an activity that is not a chip, and saves nothing', async () => {
    await expect(addDowntimeEntry({ doneAt: DONE, activity: 'yoga', minutes: 20 })).rejects.toThrow(
      new InvalidDowntimeEntryError('activity', 'Choose an activity from the list.'),
    )

    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('refuses a chip of the exercise list', async () => {
    await expect(
      addDowntimeEntry({ doneAt: DONE, activity: 'sport', minutes: 20 }),
    ).rejects.toThrow(InvalidDowntimeEntryError)
  })

  it('refuses a hidden chip on a new entry', async () => {
    await db.chips.update('gaming', { hidden: true })

    await expect(
      addDowntimeEntry({ doneAt: DONE, activity: 'gaming', minutes: 20 }),
    ).rejects.toThrow(InvalidDowntimeEntryError)
    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('accepts a chip the user added themselves', async () => {
    await db.chips.add({
      id: 'knitting',
      list: 'activity',
      label: 'Knitting',
      position: 4,
      hidden: false,
    })

    const saved = await addDowntimeEntry({ doneAt: DONE, activity: 'knitting', minutes: 20 })

    expect(saved.activity).toBe('knitting')
  })

  it('lets an entry keep a chip that was hidden after it was saved', async () => {
    const saved = await addDowntimeEntry({ doneAt: DONE, activity: 'gaming', minutes: 20 })
    await db.chips.update('gaming', { hidden: true })

    const updated = await updateDowntimeEntry(saved.id, {
      doneAt: DONE,
      activity: 'gaming',
      minutes: 45,
    })

    expect(updated).toMatchObject({ activity: 'gaming', minutes: 45 })
  })

  it('does not let an edit switch to a different hidden chip', async () => {
    const saved = await addDowntimeEntry({ doneAt: DONE, activity: 'reading', minutes: 20 })
    await db.chips.update('gaming', { hidden: true })

    await expect(
      updateDowntimeEntry(saved.id, { doneAt: DONE, activity: 'gaming', minutes: 20 }),
    ).rejects.toThrow(InvalidDowntimeEntryError)
    expect((await db.downtimeEntries.get(saved.id))?.activity).toBe('reading')
  })

  it('does not let an edit use an activity that is not a chip', async () => {
    const saved = await addDowntimeEntry({ doneAt: DONE, activity: 'reading', minutes: 20 })

    await expect(
      updateDowntimeEntry(saved.id, { doneAt: DONE, activity: 'yoga', minutes: 20 }),
    ).rejects.toThrow(InvalidDowntimeEntryError)
  })
})

describe('what the downtime form offers', () => {
  it('offers the active chips in the list order, and follows a renamed chip', async () => {
    await db.chips.update('gaming', { label: 'Video games' })

    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    expect(offered()).toEqual(['Reading', 'Video games', 'Writing', 'Meditation'])
  })

  it('does not offer a hidden chip when adding', async () => {
    await db.chips.update('writing', { hidden: true })

    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    expect(offered()).toEqual(['Reading', 'Gaming', 'Meditation'])
  })

  it('offers a chip the user added, where its position puts it', async () => {
    await db.chips.add({
      id: 'knitting',
      list: 'activity',
      label: 'Knitting',
      position: 0.5,
      hidden: false,
    })

    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    expect(offered()).toEqual(['Reading', 'Knitting', 'Gaming', 'Writing', 'Meditation'])
  })

  it('shows a hidden chip an entry already uses, chosen, when editing, and lets it stay', async () => {
    const saved = await addDowntimeEntry({ doneAt: DONE, activity: 'gaming', minutes: 20 })
    await db.chips.update('gaming', { hidden: true })

    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')

    expect(offered()).toContain('Gaming')
    expect(screen.getByRole('radio', { name: 'Gaming' })).toBeChecked()

    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value: '50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect(await db.downtimeEntries.get(saved.id)).toMatchObject({
        activity: 'gaming',
        minutes: 50,
      })
    })
  })

  it('says so calmly when the chips cannot be read, and keeps Save off', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.chips, 'where').mockImplementation(() => {
      throw new Error('storage failed')
    })

    renderWithProviders(<DowntimeForm onDone={() => undefined} />)

    expect(await screen.findByRole('status')).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})

describe('what the downtime list shows', () => {
  it('shows the current label of a renamed chip on a past entry', async () => {
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'reading', minutes: 30 })
    await db.chips.update('reading', { label: 'Books' })

    renderWithProviders(<DowntimeList />)

    expect(await screen.findByText('Books')).toBeInTheDocument()
  })

  it('still shows a chip that was hidden', async () => {
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'meditation', minutes: 10 })
    await db.chips.update('meditation', { hidden: true })

    renderWithProviders(<DowntimeList />)

    expect(await screen.findByText('Meditation')).toBeInTheDocument()
  })

  it('follows a rename that happens while it is open', async () => {
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'writing', minutes: 15 })
    renderWithProviders(<DowntimeList />)
    await screen.findByText('Writing')

    await db.chips.update('writing', { label: 'Journaling' })

    expect(await screen.findByText('Journaling')).toBeInTheDocument()
  })
})
