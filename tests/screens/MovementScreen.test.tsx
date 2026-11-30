import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import MovementScreen from '@/screens/MovementScreen'
import { renderWithProviders } from '@tests/helpers/render'

const OLDER = { movedAt: new Date(2026, 0, 2, 7, 0).getTime(), exercises: ['jogging'] } as const
const NEWER = {
  movedAt: new Date(2026, 0, 3, 18, 0).getTime(),
  exercises: ['legDay'],
  note: 'squats',
} as const

beforeEach(async () => {
  await db.movementEntries.clear()
})

async function choose(label: string): Promise<void> {
  fireEvent.click(await screen.findByRole('checkbox', { name: label }))
}

function firstDeleteButton(): HTMLElement {
  const [first] = screen.getAllByRole('button', { name: /^Delete the movement entry, / })

  if (!first) {
    throw new Error('There is no Delete action')
  }

  return first
}

describe('MovementScreen: adding', () => {
  it('has the Movement heading and invites a first entry when there are none', async () => {
    renderWithProviders(<MovementScreen />)

    expect(screen.getByRole('heading', { level: 1, name: 'Movement' })).toBeInTheDocument()
    expect(await screen.findByText(/no movement entries yet/i)).toBeInTheDocument()
  })

  it('adds a workout that then appears in the list, closes the form and returns focus', async () => {
    renderWithProviders(<MovementScreen />)
    await screen.findByText(/no movement entries yet/i)

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()

    await choose('Core day')
    await choose('Jogging')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-01-04T08:15' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'before work' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    const item = await screen.findByRole('listitem')

    expect(item).toHaveTextContent('Core day and Jogging')
    expect(item).toHaveTextContent('before work')
    expect(screen.getByText('Entry added.')).toBeInTheDocument()
    expect(screen.queryByText(/no movement entries yet/i)).not.toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add entry' })).toHaveFocus()
    })
  })

  it('still shows a saved entry after the screen is opened again, as after a reload', async () => {
    const first = renderWithProviders(<MovementScreen />)
    await screen.findByText(/no movement entries yet/i)
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    await choose('Sport')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    first.unmount()

    renderWithProviders(<MovementScreen />)

    expect(await screen.findByRole('listitem')).toHaveTextContent('Sport')
  })
})

describe('MovementScreen: editing and deleting', () => {
  let newerId: number

  beforeEach(async () => {
    await db.movementEntries.add(OLDER)
    newerId = await db.movementEntries.add(NEWER)
  })

  it('edits an entry in place and shows the change, keeping the entry where its time puts it', async () => {
    renderWithProviders(<MovementScreen />)

    const [edit] = await screen.findAllByRole('button', { name: /^Edit the movement entry, / })

    if (!edit) {
      throw new Error('There is no Edit action')
    }
    fireEvent.click(edit)

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(await screen.findByRole('checkbox', { name: 'Leg day' })).toBeChecked()

    await choose('Core day')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    })
    const items = screen.getAllByRole('listitem')

    expect(items[0]).toHaveTextContent('Leg day and Core day')
    expect(items[1]).toHaveTextContent('Jogging')
    expect(screen.getByText('Entry updated.')).toBeInTheDocument()
    expect(await db.movementEntries.get(newerId)).toMatchObject({
      id: newerId,
      exercises: ['legDay', 'coreDay'],
    })
  })

  it('deletes an entry only after a question, and announces how many are left', async () => {
    renderWithProviders(<MovementScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(firstDeleteButton())

    expect(screen.getByText('Delete this entry? This cannot be undone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    })
    expect(screen.getByText('Entry deleted. 1 entry left.')).toBeInTheDocument()
    expect(await db.movementEntries.get(newerId)).toBeUndefined()
  })

  it('shows the friendly empty state after the last entry is deleted', async () => {
    await db.movementEntries.delete(newerId)
    renderWithProviders(<MovementScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(screen.getByRole('button', { name: /^Delete the movement entry, / }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByText(/no movement entries yet/i)).toBeInTheDocument()
  })

  it('switches Add entry and the other actions off while a form or a question is open', async () => {
    renderWithProviders(<MovementScreen />)
    await screen.findAllByRole('listitem')

    fireEvent.click(firstDeleteButton())

    expect(screen.getByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Edit the movement entry, / })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Delete the movement entry, / })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))

    for (const button of screen.getAllByRole('button', {
      name: /^(Edit|Delete) the movement entry, /,
    })) {
      expect(button).toBeDisabled()
    }
  })
})
