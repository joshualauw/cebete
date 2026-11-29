import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import SleepScreen from '@/screens/SleepScreen'
import { renderWithProviders } from '@tests/helpers/render'

// An older night of 8 h, and a newer one of 6 h 30 min.
const OLDER = {
  bedTime: new Date(2026, 0, 1, 23, 0).getTime(),
  wakeTime: new Date(2026, 0, 2, 7, 0).getTime(),
}
const NEWER = {
  bedTime: new Date(2026, 0, 2, 23, 30).getTime(),
  wakeTime: new Date(2026, 0, 3, 6, 0).getTime(),
}

let olderId: number
let newerId: number

beforeEach(async () => {
  await db.sleepEntries.clear()
  olderId = await db.sleepEntries.add(OLDER)
  newerId = await db.sleepEntries.add({ ...NEWER, note: 'restless' })
})

async function editButtons(): Promise<HTMLElement[]> {
  return screen.findAllByRole('button', { name: /^Edit the sleep entry from / })
}

function deleteButtons(): HTMLElement[] {
  return screen.getAllByRole('button', { name: /^Delete the sleep entry from / })
}

function deleteButton(): HTMLElement {
  const [first] = deleteButtons()

  if (!first) {
    throw new Error('There is no Delete action')
  }

  return first
}

function itemTexts(): string[] {
  return screen.getAllByRole('listitem').map((item) => item.textContent)
}

function setTime(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

async function startEditing(index: number): Promise<void> {
  const buttons = await editButtons()
  const button = buttons[index]

  if (!button) {
    throw new Error('There is no such Edit action')
  }
  fireEvent.click(button)
}

describe('SleepScreen: editing an entry', () => {
  it('gives every entry an Edit action that names the entry, newest first', async () => {
    renderWithProviders(<SleepScreen />)

    const buttons = await editButtons()

    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveAccessibleName(/^Edit the sleep entry from .*Jan 3, 2026/)
    expect(buttons[1]).toHaveAccessibleName(/^Edit the sleep entry from .*Jan 2, 2026/)
  })

  it('opens the form in place of the entry, filled with its values', async () => {
    renderWithProviders(<SleepScreen />)

    await startEditing(0)

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(screen.getByLabelText('Went to bed')).toHaveValue('2026-01-02T23:30')
    expect(screen.getByLabelText('Woke up')).toHaveValue('2026-01-03T06:00')
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('restless')
    // The other entry is still shown, and the edited one is not shown twice.
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /^Edit the sleep entry from / })).toHaveLength(1)
  })

  it('shows the update after saving, announces it, and returns focus to the Edit action', async () => {
    renderWithProviders(<SleepScreen />)
    await startEditing(0)

    setTime('Woke up', '2026-01-03T06:30')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'much better' },
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    })
    expect(itemTexts()[0]).toContain('7 h')
    expect(itemTexts()[0]).toContain('much better')
    expect(screen.getByText('Entry updated.')).toBeInTheDocument()
    await waitFor(() => {
      expect(document.activeElement).toHaveAccessibleName(/^Edit the sleep entry from /)
    })
    expect(await db.sleepEntries.get(newerId)).toMatchObject({ id: newerId, note: 'much better' })
  })

  it('moves an entry where its wake-up time places it, and keeps it after the screen reopens', async () => {
    const view = renderWithProviders(<SleepScreen />)
    await startEditing(1)

    setTime('Went to bed', '2026-01-04T00:00')
    setTime('Woke up', '2026-01-04T08:00')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(itemTexts()[0]).toContain('8 h')
    })
    expect(itemTexts()[1]).toContain('6 h 30 min')
    view.unmount()

    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    expect(itemTexts()[0]).toContain('8 h')
    expect(await db.sleepEntries.get(olderId)).toMatchObject({ id: olderId })
  })

  it('leaves the entry as it was when the edit is cancelled, and returns focus', async () => {
    renderWithProviders(<SleepScreen />)
    await startEditing(0)

    setTime('Woke up', '2026-01-03T09:00')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    expect(itemTexts()[0]).toContain('6 h 30 min')
    await waitFor(() => {
      expect(document.activeElement).toHaveAccessibleName(/^Edit the sleep entry from /)
    })
  })

  it('explains an edit that overlaps another night and keeps the entry as it was', async () => {
    renderWithProviders(<SleepScreen />)
    await startEditing(1)

    setTime('Went to bed', '2026-01-02T22:00')
    setTime('Woke up', '2026-01-03T01:00')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/overlaps another sleep entry/i)
    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(await db.sleepEntries.get(olderId)).toMatchObject(OLDER)
  })

  it('closes the form of an entry that is deleted somewhere else', async () => {
    renderWithProviders(<SleepScreen />)
    await startEditing(0)

    await db.sleepEntries.delete(newerId)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })
})

describe('SleepScreen: deleting an entry', () => {
  it('asks first, with Keep focused, and Keep leaves the entry alone', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(deleteButton())

    expect(screen.getByText('Delete this entry? This cannot be undone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))

    expect(screen.queryByText('Delete this entry? This cannot be undone.')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(await db.sleepEntries.count()).toBe(2)
    expect(deleteButtons()[0]).toHaveFocus()
  })

  it('removes the entry after a confirmation and announces how many are left', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(deleteButton())
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    })
    expect(screen.queryByText('restless')).not.toBeInTheDocument()
    expect(screen.getByText('Entry deleted. 1 entry left.')).toBeInTheDocument()
    expect(await db.sleepEntries.get(newerId)).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Add entry' })).toBeEnabled()
  })

  it('shows the friendly empty state after the last entry is deleted', async () => {
    await db.sleepEntries.delete(olderId)
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(deleteButton())
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByText(/no sleep entries yet/i)).toBeInTheDocument()
    expect(screen.getByText('Entry deleted. No entries left.')).toBeInTheDocument()
  })
})

describe('SleepScreen: one form or question at a time', () => {
  it('switches Add entry and the other actions off while an entry is being edited', async () => {
    renderWithProviders(<SleepScreen />)
    await startEditing(0)

    expect(screen.getByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Edit the sleep entry from / })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Delete the sleep entry from / })).toBeDisabled()
  })

  it('switches Add entry and the other actions off while a delete question is open', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(deleteButton())

    expect(screen.getByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Edit the sleep entry from / })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Delete the sleep entry from / })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Yes, delete' })).toBeEnabled()
  })

  it('switches every Edit and Delete action off while the add form is open', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    for (const button of [...(await editButtons()), ...deleteButtons()]) {
      expect(button).toBeDisabled()
    }
  })

  it('announces a new entry politely', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    setTime('Went to bed', '2026-01-10T23:00')
    setTime('Woke up', '2026-01-11T07:00')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Entry added.')).toBeInTheDocument()
  })
})
