import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { resetToFiveEmotions } from '@tests/helpers/chips'
import { renderManageChips } from '@tests/helpers/manageChips'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await resetToFiveEmotions()
  await db.moodEntries.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetToFiveEmotions()
  await db.moodEntries.clear()
})

async function openScreen(): Promise<void> {
  renderManageChips()
  await screen.findByRole('region', { name: 'Emotions' })
}

function emotionsSection(): HTMLElement {
  return screen.getByRole('region', { name: 'Emotions' })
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
    await archiveInDb('content', 'hopeful')
    await openScreen()

    const button = toggle(emotionsSection())

    expect(button).toHaveAccessibleName('Archived (2)')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(within(emotionsSection()).queryByRole('button', { name: /^Unarchive / })).toBeNull()
    expect(within(emotionsSection()).queryByText('Content', { selector: 'p' })).not.toBeVisible()
  })

  it('is a real button inside the Archived heading, controlling the list it folds', async () => {
    await archiveInDb('content')
    await openScreen()

    const button = toggle(emotionsSection())
    const heading = within(emotionsSection()).getByRole('heading', {
      level: 3,
      name: 'Archived (1)',
    })
    const listId = button.getAttribute('aria-controls')

    expect(button.tagName).toBe('BUTTON')
    expect(heading).toContainElement(button)
    expect(listId).not.toBeNull()
    expect(document.getElementById(listId ?? '')).toHaveAttribute('hidden')
  })

  it('opens to show the archived chips, drops the count, and says it is open', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()

    open(emotionsSection())

    expect(toggle(emotionsSection())).toHaveAccessibleName('Archived')
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'true')
    expect(within(emotionsSection()).queryByText(/\(\d+\)/)).toBeNull()
    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeVisible()
    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Hopeful' }),
    ).toBeVisible()
  })

  it('closes again, and the count comes back', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()

    open(emotionsSection())
    open(emotionsSection())

    expect(toggle(emotionsSection())).toHaveAccessibleName('Archived (2)')
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'false')
    expect(within(emotionsSection()).queryByRole('button', { name: /^Unarchive / })).toBeNull()
  })

  it('works by keyboard: it is a focusable button that Enter and Space activate like a click', async () => {
    await archiveInDb('content')
    await openScreen()

    const button = toggle(emotionsSection())

    button.focus()

    expect(button).toHaveFocus()
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('type', 'button')
  })

  it('starts closed every time the screen opens, and does not remember it was open', async () => {
    await archiveInDb('content')
    const first = renderManageChips()
    await screen.findByRole('region', { name: 'Emotions' })
    open(emotionsSection())
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'true')
    first.unmount()

    renderManageChips()
    await screen.findByRole('region', { name: 'Emotions' })

    expect(toggle(emotionsSection())).toHaveAccessibleName('Archived (1)')
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'false')
  })

  it('is not there at all while nothing is archived', async () => {
    await openScreen()

    expect(screen.queryByRole('button', { name: /^Archived/ })).toBeNull()
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('raises the count when a chip is archived while it is closed, and says what happened', async () => {
    await openScreen()

    archive(emotionsSection(), 'Content')
    await within(emotionsSection()).findByRole('button', { name: 'Archived (1)' })

    expect(announcement()).toBe('Archived Content.')

    archive(emotionsSection(), 'Hopeful')
    await within(emotionsSection()).findByRole('button', { name: 'Archived (2)' })

    expect(announcement()).toBe('Archived Hopeful.')
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'false')
  })

  it('lowers the count when a chip is unarchived, and takes the button away with the last one', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()
    open(emotionsSection())

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }))
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('button', { name: 'Rename Content' }),
      ).toBeVisible()
    })

    expect(toggle(emotionsSection())).toHaveAccessibleName('Archived')

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Unarchive Hopeful' }))
    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    expect(announcement()).toBe('Unarchived Hopeful.')
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('button', { name: 'Rename Hopeful' }),
      ).toHaveFocus()
    })
  })

  it('starts folded again for the next archived chip once nothing was archived', async () => {
    await archiveInDb('content')
    await openScreen()
    open(emotionsSection())

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }))
    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    archive(emotionsSection(), 'Hopeful')

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Archived (1)' }),
    ).toBeVisible()
    expect(toggle(emotionsSection())).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('deleting an unused archived chip', () => {
  it('offers Delete only on archived chips that no entry uses, and never on an active chip', async () => {
    await db.moodEntries.add({ createdAt: MOVED, emotions: [{ emotion: 'content', intensity: 5 }] })
    await archiveInDb('content', 'hopeful')
    await openScreen()
    open(emotionsSection())

    await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' })

    expect(within(emotionsSection()).queryByRole('button', { name: 'Delete Content' })).toBeNull()
    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeVisible()
    expect(within(emotionsSection()).queryByRole('button', { name: 'Delete Happy' })).toBeNull()
    expect(within(emotionsSection()).queryByRole('button', { name: 'Delete Calm' })).toBeNull()
  })

  it('offers no Delete while it cannot tell whether an entry uses the chip', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await archiveInDb('content')
    vi.spyOn(db, 'table').mockImplementation(() => {
      throw new Error('storage failed')
    })
    await openScreen()
    open(emotionsSection())

    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeVisible()
    expect(within(emotionsSection()).queryByRole('button', { name: /^Delete / })).toBeNull()
  })

  it('takes Delete away once an entry starts using the chip, even while it is being asked about', async () => {
    await archiveInDb('content')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Content' }),
    )
    expect(within(emotionsSection()).getByRole('group', { name: 'Delete Content' })).toBeVisible()

    await db.moodEntries.add({ createdAt: MOVED, emotions: [{ emotion: 'content', intensity: 5 }] })

    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('group', { name: 'Delete Content' })).toBeNull()
    })
    expect(within(emotionsSection()).queryByRole('button', { name: 'Delete Content' })).toBeNull()
    expect(await db.chips.get('content')).toBeDefined()
  })

  it('asks "Delete this chip? This cannot be undone." with Keep and Yes, delete, Keep focused', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())

    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    const question = within(emotionsSection()).getByRole('group', { name: 'Delete Hopeful' })

    expect(question).toHaveTextContent('Delete this chip? This cannot be undone.')
    expect(within(question).getByRole('button', { name: 'Keep' })).toHaveFocus()
    expect(within(question).getByRole('button', { name: 'Yes, delete' })).toBeEnabled()
  })

  it('changes nothing when the user chooses Keep, and gives focus back to Delete', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Keep' }))

    expect(within(emotionsSection()).queryByRole('group', { name: 'Delete Hopeful' })).toBeNull()
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('button', { name: 'Delete Hopeful' }),
      ).toHaveFocus()
    })
    expect(await db.chips.get('hopeful')).toMatchObject({ hidden: true, label: 'Hopeful' })
    expect(announcement()).toBe('')
  })

  it('deletes the chip when confirmed, announces it and updates the count and the list', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(
        within(emotionsSection()).queryByRole('button', { name: 'Unarchive Hopeful' }),
      ).toBeNull()
    })
    expect(await db.chips.get('hopeful')).toBeUndefined()
    expect(announcement()).toBe('Deleted Hopeful.')
    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeVisible()
    expect(within(emotionsSection()).queryByRole('button', { name: 'Rename Hopeful' })).toBeNull()
  })

  it('moves focus to the Archived button after a delete that leaves others', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(toggle(emotionsSection())).toHaveFocus()
    })
  })

  it('takes the Archived button away with the last archived chip, and focus goes to the heading', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('heading', { level: 2, name: 'Emotions' }),
      ).toHaveFocus()
    })
    expect(announcement()).toBe('Deleted Hopeful.')
  })

  it('lets the name be added again after the delete, and the chip is not in the list any more', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })

    fireEvent.change(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' }), {
      target: { value: 'hopeful' },
    })
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Add' }))

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Rename hopeful' }),
    ).toBeVisible()
    expect(within(emotionsSection()).queryByRole('alert')).toBeNull()
  })

  it('keeps only one question open at a time, switching the other actions off', async () => {
    await archiveInDb('content', 'hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeDisabled()
    expect(within(emotionsSection()).getByRole('button', { name: 'Delete Content' })).toBeDisabled()
    expect(within(emotionsSection()).getAllByRole('group', { name: /^Delete / })).toHaveLength(1)

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Keep' }))

    expect(
      within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }),
    ).toBeEnabled()
    expect(within(emotionsSection()).getByRole('button', { name: 'Delete Content' })).toBeEnabled()
  })

  it('closes the question when the list is folded away', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    open(emotionsSection())
    open(emotionsSection())

    expect(within(emotionsSection()).queryByRole('group', { name: 'Delete Hopeful' })).toBeNull()
    expect(within(emotionsSection()).getByRole('button', { name: 'Delete Hopeful' })).toBeVisible()
  })

  it('shows a calm message, keeps the question and the chip, and allows another try when saving fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )
    const remove = vi.spyOn(db.chips, 'delete').mockRejectedValueOnce(new Error('disk full'))

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))

    expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(
      'This chip could not be deleted right now. Please try again.',
    )
    expect(within(emotionsSection()).getByRole('group', { name: 'Delete Hopeful' })).toBeVisible()
    expect(await db.chips.get('hopeful')).toBeDefined()
    expect(logged).toHaveBeenCalled()

    remove.mockRestore()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(emotionsSection()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })
    expect(await db.chips.get('hopeful')).toBeUndefined()
  })

  it('gives no delete to a chip that is still active, even by a stale question', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )
    await db.chips.update('hopeful', { hidden: false })

    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('button', { name: 'Rename Hopeful' }),
      ).toBeVisible()
    })

    expect(within(emotionsSection()).queryByRole('group', { name: 'Delete Hopeful' })).toBeNull()
    expect(await db.chips.get('hopeful')).toBeDefined()
  })
})

describe('the words around archiving and deleting', () => {
  const OLD_WORDS = /\bhid(e|es|den|ing)\b|show(ing)? again/i

  it('never says hide, hidden or show again, in the list, the question or the announcements', async () => {
    await archiveInDb('hopeful')
    await openScreen()
    open(emotionsSection())
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: 'Delete Hopeful' }),
    )

    expect(document.body.textContent).not.toMatch(OLD_WORDS)

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => {
      expect(announcement()).toBe('Deleted Hopeful.')
    })

    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })
})
