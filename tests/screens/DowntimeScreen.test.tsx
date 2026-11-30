import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import DowntimeScreen from '@/screens/DowntimeScreen'
import { renderWithProviders } from '@tests/helpers/render'

const OLDER = {
  doneAt: new Date(2026, 0, 2, 7, 0).getTime(),
  activity: 'gaming',
  minutes: 60,
} as const
const NEWER = {
  doneAt: new Date(2026, 0, 3, 21, 0).getTime(),
  activity: 'reading',
  minutes: 40,
  note: 'a good chapter',
} as const

beforeEach(async () => {
  await db.downtimeEntries.clear()
})

async function choose(label: string): Promise<void> {
  fireEvent.click(await screen.findByRole('radio', { name: label }))
}

function firstDeleteButton(): HTMLElement {
  const [first] = screen.getAllByRole('button', { name: /^Delete the downtime entry, / })

  if (!first) {
    throw new Error('There is no Delete action')
  }

  return first
}

describe('DowntimeScreen: adding', () => {
  it('has the Downtime heading and invites a first entry when there are none', async () => {
    renderWithProviders(<DowntimeScreen />)

    expect(screen.getByRole('heading', { level: 1, name: 'Downtime' })).toBeInTheDocument()
    expect(await screen.findByText(/no downtime entries yet/i)).toBeInTheDocument()
  })

  it('adds an entry that then appears in the list, closes the form and returns focus', async () => {
    renderWithProviders(<DowntimeScreen />)
    await screen.findByText(/no downtime entries yet/i)

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()

    await choose('Writing')
    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), {
      target: { value: '25' },
    })
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-01-04T08:15' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'before work' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    const item = await screen.findByRole('listitem')

    expect(item).toHaveTextContent('Writing')
    expect(item).toHaveTextContent('25 min')
    expect(item).toHaveTextContent('before work')
    expect(screen.getByText('Entry added.')).toBeInTheDocument()
    expect(screen.queryByText(/no downtime entries yet/i)).not.toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add entry' })).toHaveFocus()
    })
  })

  it('cannot save until an activity and minutes are given', async () => {
    renderWithProviders(<DowntimeScreen />)
    await screen.findByText(/no downtime entries yet/i)

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    await choose('Meditation')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), {
      target: { value: '10' },
    })

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('still shows a saved entry after the screen is opened again, as after a reload', async () => {
    const first = renderWithProviders(<DowntimeScreen />)
    await screen.findByText(/no downtime entries yet/i)
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    await choose('Gaming')
    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), {
      target: { value: '30' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    first.unmount()

    renderWithProviders(<DowntimeScreen />)

    expect(await screen.findByRole('listitem')).toHaveTextContent('Gaming')
  })
})

describe('DowntimeScreen: editing and deleting', () => {
  let newerId: number

  beforeEach(async () => {
    await db.downtimeEntries.add(OLDER)
    newerId = await db.downtimeEntries.add(NEWER)
  })

  it('edits an entry in place and shows the change, keeping the entry where its time puts it', async () => {
    renderWithProviders(<DowntimeScreen />)

    const [edit] = await screen.findAllByRole('button', { name: /^Edit the downtime entry, / })

    if (!edit) {
      throw new Error('There is no Edit action')
    }
    fireEvent.click(edit)

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: 'Reading' })).toBeChecked()

    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), {
      target: { value: '90' },
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    })
    const items = screen.getAllByRole('listitem')

    expect(items[0]).toHaveTextContent('Reading')
    expect(items[0]).toHaveTextContent('1 h 30 min')
    expect(items[1]).toHaveTextContent('Gaming')
    expect(screen.getByText('Entry updated.')).toBeInTheDocument()
    expect(await db.downtimeEntries.get(newerId)).toMatchObject({
      id: newerId,
      activity: 'reading',
      minutes: 90,
    })
  })

  it('deletes an entry only after a question, and announces how many are left', async () => {
    renderWithProviders(<DowntimeScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(firstDeleteButton())

    expect(screen.getByText('Delete this entry? This cannot be undone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    })
    expect(screen.getByText('Entry deleted. 1 entry left.')).toBeInTheDocument()
    expect(await db.downtimeEntries.get(newerId)).toBeUndefined()
  })

  it('shows the friendly empty state after the last entry is deleted', async () => {
    await db.downtimeEntries.delete(newerId)
    renderWithProviders(<DowntimeScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(screen.getByRole('button', { name: /^Delete the downtime entry, / }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByText(/no downtime entries yet/i)).toBeInTheDocument()
  })

  it('switches Add entry and the other actions off while a form or a question is open', async () => {
    renderWithProviders(<DowntimeScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(firstDeleteButton())

    expect(screen.getByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Edit the downtime entry, / })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Delete the downtime entry, / })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    for (const button of screen.getAllByRole('button', {
      name: /^(Edit|Delete) the downtime entry, /,
    })) {
      expect(button).toBeDisabled()
    }
  })
})
