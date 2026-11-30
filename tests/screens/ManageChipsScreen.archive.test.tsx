import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'
import { renderManageChips, switchToTab } from '@tests/helpers/manageChips'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await resetChips()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetChips()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

async function openScreen(tab: 'Exercises' | 'Activities' = 'Exercises'): Promise<void> {
  renderManageChips(tab)
  await screen.findByRole('region', { name: tab })
}

function exercises(): HTMLElement {
  return screen.getByRole('region', { name: 'Exercises' })
}

function activities(): HTMLElement {
  return screen.getByRole('region', { name: 'Activities' })
}

function announcement(): string {
  return screen.getByRole('status').textContent
}

function archive(section: HTMLElement, label: string): void {
  fireEvent.click(within(section).getByRole('button', { name: `Archive ${label}` }))
}

/** The button that folds the archived list, whatever it says (the count shows only when closed). */
function toggle(section: HTMLElement): HTMLElement {
  return within(section).getByRole('button', { name: /^Archived/ })
}

function open(section: HTMLElement): void {
  fireEvent.click(toggle(section))
}

async function archiveInDb(...keys: string[]): Promise<void> {
  await db.chips.bulkUpdate(keys.map((key) => ({ key, changes: { hidden: true } })))
}

describe('the folded archived list', () => {
  it('shows only a button with the count, and no archived chip, while it is closed', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()

    const button = toggle(exercises())

    expect(button).toHaveAccessibleName('Archived (2)')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(within(exercises()).queryByRole('button', { name: /^Unarchive / })).toBeNull()
    expect(within(exercises()).queryByText('Sport', { selector: 'p' })).not.toBeVisible()
  })

  it('is a real button inside the Archived heading, controlling the list it folds', async () => {
    await archiveInDb('sport')
    await openScreen()

    const button = toggle(exercises())
    const heading = within(exercises()).getByRole('heading', { level: 3, name: 'Archived (1)' })
    const listId = button.getAttribute('aria-controls')

    expect(button.tagName).toBe('BUTTON')
    expect(heading).toContainElement(button)
    expect(listId).not.toBeNull()
    expect(document.getElementById(listId ?? '')).toHaveAttribute('hidden')
  })

  it('opens to show the archived chips, drops the count, and says it is open', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()

    open(exercises())

    expect(toggle(exercises())).toHaveAccessibleName('Archived')
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'true')
    expect(within(exercises()).queryByText(/\(\d+\)/)).toBeNull()
    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeVisible()
    expect(within(exercises()).getByRole('button', { name: 'Unarchive Jogging' })).toBeVisible()
  })

  it('closes again, and the count comes back', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()

    open(exercises())
    open(exercises())

    expect(toggle(exercises())).toHaveAccessibleName('Archived (2)')
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'false')
    expect(within(exercises()).queryByRole('button', { name: /^Unarchive / })).toBeNull()
  })

  it('works by keyboard: it is a focusable button that Enter and Space activate like a click', async () => {
    await archiveInDb('sport')
    await openScreen()

    const button = toggle(exercises())

    button.focus()

    expect(button).toHaveFocus()
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('type', 'button')
  })

  it('starts closed every time the screen opens, and does not remember it was open', async () => {
    await archiveInDb('sport')
    const first = renderManageChips()
    await screen.findByRole('region', { name: 'Exercises' })
    open(exercises())
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'true')
    first.unmount()

    renderManageChips()
    await screen.findByRole('region', { name: 'Exercises' })

    expect(toggle(exercises())).toHaveAccessibleName('Archived (1)')
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps one list apart from the other', async () => {
    await archiveInDb('gaming')
    await openScreen('Activities')

    expect(toggle(activities())).toHaveAccessibleName('Archived (1)')

    await switchToTab('Exercises')

    expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
  })

  it('is not there at all while nothing is archived', async () => {
    await openScreen()

    expect(screen.queryByRole('button', { name: /^Archived/ })).toBeNull()
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('raises the count when a chip is archived while it is closed, and says what happened', async () => {
    await openScreen()

    archive(exercises(), 'Sport')
    await within(exercises()).findByRole('button', { name: 'Archived (1)' })

    expect(announcement()).toBe('Archived Sport.')

    archive(exercises(), 'Jogging')
    await within(exercises()).findByRole('button', { name: 'Archived (2)' })

    expect(announcement()).toBe('Archived Jogging.')
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'false')
  })

  it('lowers the count when a chip is unarchived, and takes the button away with the last one', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()
    open(exercises())

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Unarchive Sport' }))
    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Rename Sport' })).toBeVisible()
    })

    expect(toggle(exercises())).toHaveAccessibleName('Archived')

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Unarchive Jogging' }))
    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    expect(announcement()).toBe('Unarchived Jogging.')
    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Rename Jogging' })).toHaveFocus()
    })
  })

  it('starts folded again for the next archived chip once nothing was archived', async () => {
    await archiveInDb('sport')
    await openScreen()
    open(exercises())

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Unarchive Sport' }))
    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    archive(exercises(), 'Jogging')

    expect(await within(exercises()).findByRole('button', { name: 'Archived (1)' })).toBeVisible()
    expect(toggle(exercises())).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('deleting an unused archived chip', () => {
  it('offers Delete only on archived chips that no entry uses, and never on an active chip', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })
    await archiveInDb('sport', 'jogging')
    await openScreen()
    open(exercises())

    await within(exercises()).findByRole('button', { name: 'Delete Jogging' })

    expect(within(exercises()).queryByRole('button', { name: 'Delete Sport' })).toBeNull()
    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeVisible()
    expect(within(exercises()).queryByRole('button', { name: 'Delete Leg day' })).toBeNull()
    expect(within(exercises()).queryByRole('button', { name: 'Delete Full body' })).toBeNull()
  })

  it('judges each list by its own entries', async () => {
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'gaming', minutes: 20 })
    await archiveInDb('gaming', 'writing', 'sport')
    await openScreen('Activities')
    open(activities())

    expect(
      await within(activities()).findByRole('button', { name: 'Delete Writing' }),
    ).toBeVisible()
    expect(within(activities()).queryByRole('button', { name: 'Delete Gaming' })).toBeNull()

    await switchToTab('Exercises')
    open(exercises())

    expect(within(exercises()).getByRole('button', { name: 'Delete Sport' })).toBeVisible()
  })

  it('offers no Delete while it cannot tell whether an entry uses the chip', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await archiveInDb('sport')
    vi.spyOn(db, 'table').mockImplementation(() => {
      throw new Error('storage failed')
    })
    await openScreen()
    open(exercises())

    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeVisible()
    expect(within(exercises()).queryByRole('button', { name: /^Delete / })).toBeNull()
  })

  it('takes Delete away once an entry starts using the chip, even while it is being asked about', async () => {
    await archiveInDb('sport')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Sport' }))
    expect(within(exercises()).getByRole('group', { name: 'Delete Sport' })).toBeVisible()

    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })

    await waitFor(() => {
      expect(within(exercises()).queryByRole('group', { name: 'Delete Sport' })).toBeNull()
    })
    expect(within(exercises()).queryByRole('button', { name: 'Delete Sport' })).toBeNull()
    expect(await db.chips.get('sport')).toBeDefined()
  })

  it('asks "Delete this chip? This cannot be undone." with Keep and Yes, delete, Keep focused', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())

    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    const question = within(exercises()).getByRole('group', { name: 'Delete Jogging' })

    expect(question).toHaveTextContent('Delete this chip? This cannot be undone.')
    expect(within(question).getByRole('button', { name: 'Keep' })).toHaveFocus()
    expect(within(question).getByRole('button', { name: 'Yes, delete' })).toBeEnabled()
  })

  it('changes nothing when the user chooses Keep, and gives focus back to Delete', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Keep' }))

    expect(within(exercises()).queryByRole('group', { name: 'Delete Jogging' })).toBeNull()
    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Delete Jogging' })).toHaveFocus()
    })
    expect(await db.chips.get('jogging')).toMatchObject({ hidden: true, label: 'Jogging' })
    expect(announcement()).toBe('')
  })

  it('deletes the chip when confirmed, announces it and updates the count and the list', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: 'Unarchive Jogging' })).toBeNull()
    })
    expect(await db.chips.get('jogging')).toBeUndefined()
    expect(announcement()).toBe('Deleted Jogging.')
    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeVisible()
    expect(within(exercises()).queryByRole('button', { name: 'Rename Jogging' })).toBeNull()
  })

  it('moves focus to the Archived button after a delete that leaves others', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(toggle(exercises())).toHaveFocus()
    })
  })

  it('takes the Archived button away with the last archived chip, and focus goes to the heading', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })
    await waitFor(() => {
      expect(
        within(exercises()).getByRole('heading', { level: 2, name: 'Exercises' }),
      ).toHaveFocus()
    })
    expect(announcement()).toBe('Deleted Jogging.')
  })

  it('lets the name be added again after the delete, and the chip is not in the list any more', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'New exercise' }), {
      target: { value: 'jogging' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Add' }))

    expect(await within(exercises()).findByRole('button', { name: 'Rename jogging' })).toBeVisible()
    expect(within(exercises()).queryByRole('alert')).toBeNull()
  })

  it('keeps only one question open at a time, switching the other actions off', async () => {
    await archiveInDb('sport', 'jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeDisabled()
    expect(within(exercises()).getByRole('button', { name: 'Delete Sport' })).toBeDisabled()
    expect(within(exercises()).getAllByRole('group', { name: /^Delete / })).toHaveLength(1)

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Keep' }))

    expect(within(exercises()).getByRole('button', { name: 'Unarchive Sport' })).toBeEnabled()
    expect(within(exercises()).getByRole('button', { name: 'Delete Sport' })).toBeEnabled()
  })

  it('closes the question when the list is folded away', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    open(exercises())
    open(exercises())

    expect(within(exercises()).queryByRole('group', { name: 'Delete Jogging' })).toBeNull()
    expect(within(exercises()).getByRole('button', { name: 'Delete Jogging' })).toBeVisible()
  })

  it('shows a calm message, keeps the question and the chip, and allows another try when saving fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))
    const remove = vi.spyOn(db.chips, 'delete').mockRejectedValueOnce(new Error('disk full'))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))

    expect(await within(exercises()).findByRole('alert')).toHaveTextContent(
      'This chip could not be deleted right now. Please try again.',
    )
    expect(within(exercises()).getByRole('group', { name: 'Delete Jogging' })).toBeVisible()
    expect(await db.chips.get('jogging')).toBeDefined()
    expect(logged).toHaveBeenCalled()

    remove.mockRestore()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })
    expect(await db.chips.get('jogging')).toBeUndefined()
  })

  it('gives no delete to a chip that is still active, even by a stale question', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))
    await db.chips.update('jogging', { hidden: false })

    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Rename Jogging' })).toBeVisible()
    })

    expect(within(exercises()).queryByRole('group', { name: 'Delete Jogging' })).toBeNull()
    expect(await db.chips.get('jogging')).toBeDefined()
  })
})

describe('the words around archiving and deleting', () => {
  const OLD_WORDS = /\bhid(e|es|den|ing)\b|show(ing)? again/i

  it('never says hide, hidden or show again, in the list, the question or the announcements', async () => {
    await archiveInDb('jogging')
    await openScreen()
    open(exercises())
    fireEvent.click(await within(exercises()).findByRole('button', { name: 'Delete Jogging' }))

    expect(document.body.textContent).not.toMatch(OLD_WORDS)

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => {
      expect(announcement()).toBe('Deleted Jogging.')
    })

    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })
})
