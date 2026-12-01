import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { resetToFiveEmotions } from '@tests/helpers/chips'
import { renderManageChips } from '@tests/helpers/manageChips'

beforeEach(async () => {
  await resetToFiveEmotions()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetToFiveEmotions()
})

async function openScreen(): Promise<void> {
  renderManageChips()
  await screen.findByRole('region', { name: 'Emotions' })
}

function emotionsSection(): HTMLElement {
  return screen.getByRole('region', { name: 'Emotions' })
}

/** The names of the active chips in a section, in order, read from their Rename actions. */
function active(section: HTMLElement): string[] {
  return within(section)
    .queryAllByRole('button', { name: /^Rename / })
    .map((button) => button.textContent.replace(/^Rename\s*/, '').trim())
}

function archivedNames(section: HTMLElement): string[] {
  return within(section)
    .queryAllByRole('button', { name: /^Unarchive / })
    .map((button) => button.textContent.replace(/^Unarchive\s*/, '').trim())
}

/** Opens the folded archived list of a section, as the user would. */
async function openArchived(section: HTMLElement): Promise<void> {
  fireEvent.click(await within(section).findByRole('button', { name: /^Archived \(\d+\)$/ }))
}

function announcement(): string {
  return screen.getByRole('status').textContent
}

function add(section: HTMLElement, noun: string, name: string): void {
  fireEvent.change(within(section).getByRole('textbox', { name: `New ${noun}` }), {
    target: { value: name },
  })
  fireEvent.click(within(section).getByRole('button', { name: 'Add' }))
}

describe('ManageChipsScreen: what it shows', () => {
  it('has its heading and a way back to Settings', async () => {
    await openScreen()

    expect(screen.getByRole('heading', { level: 1, name: 'Manage chips' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('shows the emotions with the five of the test list, in order', async () => {
    await openScreen()

    expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Hopeful', 'Content'])
  })

  it('shows the emotion list directly, with no tabs to switch between lists', async () => {
    await openScreen()

    expect(screen.queryByRole('navigation', { name: 'Chip lists' })).not.toBeInTheDocument()
  })

  it('has no Archived heading while nothing is archived', async () => {
    await openScreen()

    expect(screen.queryByRole('heading', { name: 'Archived' })).not.toBeInTheDocument()
  })

  it('shows nothing while the chips are loading', () => {
    renderManageChips()

    expect(screen.queryByRole('region', { name: 'Emotions' })).not.toBeInTheDocument()
  })

  it('says so calmly when the chips cannot be read, and the rest of the screen stays', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.chips, 'where').mockImplementation(() => {
      throw new Error('storage failed')
    })

    renderManageChips()

    expect(await screen.findAllByText(/could not be loaded right now/i)).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Manage chips' })).toBeInTheDocument()
  })
})

describe('ManageChipsScreen: adding', () => {
  it('adds a chip at the end of its list, clears the field, keeps focus in it and announces it', async () => {
    await openScreen()

    add(emotionsSection(), 'emotion', 'Yoga')

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Rename Yoga' }),
    ).toBeVisible()
    expect(active(emotionsSection()).at(-1)).toBe('Yoga')
    expect(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' })).toHaveValue('')
    await waitFor(() => {
      expect(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' })).toHaveFocus()
    })
    expect(announcement()).toBe('Added Yoga.')
    expect(await db.chips.where('list').equals('emotion').count()).toBe(6)
  })

  it.each([
    ['an empty name', '', 'Type a name for the chip.'],
    ['a name that is too long', 'x'.repeat(25), 'A name can be at most 24 characters.'],
    ['a name that is already used', 'happy', 'There is already a chip with that name.'],
  ])(
    'refuses %s, explains it, keeps what was typed and adds nothing',
    async (_label, name, message) => {
      await openScreen()

      add(emotionsSection(), 'emotion', name)

      expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(message)
      expect(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' })).toHaveValue(
        name,
      )
      expect(await db.chips.where('list').equals('emotion').count()).toBe(5)
    },
  )

  it('switches Add off and says why when the list is full, archived chips counting', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: 25 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'emotion' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: index % 2 === 0,
      })),
    )

    await openScreen()

    expect(within(emotionsSection()).getByRole('button', { name: 'Add' })).toBeDisabled()
    expect(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' })).toBeDisabled()
    expect(within(emotionsSection()).getByText(/this list is full/i)).toBeInTheDocument()
  })
})

describe('ManageChipsScreen: renaming', () => {
  it('renames a chip, announces it, and gives focus back to its Rename action', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Rename Happy' }))

    const field = within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' })

    expect(field).toHaveValue('Happy')
    expect(field).toHaveFocus()

    fireEvent.change(field, { target: { value: '  Squat day ' } })
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Save' }))

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Rename Squat day' }),
    ).toHaveFocus()
    expect(active(emotionsSection())).toEqual([
      'Calm',
      'Squat day',
      'Grateful',
      'Hopeful',
      'Content',
    ])
    expect(announcement()).toBe('Renamed to Squat day.')
    expect(await db.chips.get('happy')).toMatchObject({ label: 'Squat day', position: 1 })
  })

  it('refuses a name already used, keeps what was typed and the old name, and lets the user cancel', async () => {
    await openScreen()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Rename Happy' }))

    fireEvent.change(
      within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' }),
      {
        target: { value: 'GRATEFUL' },
      },
    )
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Save' }))

    expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(
      'There is already a chip with that name.',
    )
    expect(
      within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' }),
    ).toHaveValue('GRATEFUL')

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Cancel' }))

    expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Hopeful', 'Content'])
    expect((await db.chips.get('happy'))?.label).toBe('Happy')
    expect(within(emotionsSection()).getByRole('button', { name: 'Rename Happy' })).toHaveFocus()
  })

  it('refuses an empty name and a name that is too long', async () => {
    await openScreen()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Rename Content' }))
    const field = within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' })

    fireEvent.change(field, { target: { value: '   ' } })
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Save' }))
    expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(
      'Type a name for the chip.',
    )

    fireEvent.change(field, { target: { value: 'x'.repeat(25) } })
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(within(emotionsSection()).getByRole('alert')).toHaveTextContent(
        /at most 24 characters/i,
      )
    })
  })

  it('closes without a change when Escape is pressed', async () => {
    await openScreen()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Rename Content' }))

    fireEvent.keyDown(
      within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' }),
      {
        key: 'Escape',
      },
    )

    expect(
      within(emotionsSection()).getByRole('button', { name: 'Rename Content' }),
    ).toBeInTheDocument()
    expect(announcement()).toBe('')
  })

  it('lets a chip be renamed to its own name or to the same name in another case', async () => {
    await openScreen()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Rename Content' }))

    fireEvent.change(
      within(emotionsSection()).getByRole('textbox', { name: 'Name of the emotion' }),
      {
        target: { value: 'CONTENT' },
      },
    )
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Save' }))

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Rename CONTENT' }),
    ).toBeVisible()
  })
})

describe('ManageChipsScreen: moving', () => {
  it('moves a chip down, announces it, and keeps focus on the same action', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Move Calm down' }))

    await waitFor(() => {
      expect(active(emotionsSection())).toEqual(['Happy', 'Calm', 'Grateful', 'Hopeful', 'Content'])
    })
    expect(announcement()).toBe('Moved Calm down.')
    expect(within(emotionsSection()).getByRole('button', { name: 'Move Calm down' })).toHaveFocus()
    expect((await db.chips.get('calm'))?.position).toBe(1)
  })

  it('moves a chip up', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Move Content up' }))

    await waitFor(() => {
      expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Content', 'Hopeful'])
    })
    expect(announcement()).toBe('Moved Content up.')
  })

  it('switches the up chevron off on the first chip and the down chevron off on the last', async () => {
    await openScreen()

    expect(within(emotionsSection()).getByRole('button', { name: 'Move Calm up' })).toBeDisabled()
    expect(
      within(emotionsSection()).getByRole('button', { name: 'Move Content down' }),
    ).toBeDisabled()
    expect(within(emotionsSection()).getByRole('button', { name: 'Move Calm down' })).toBeEnabled()
  })

  it('moves focus to the other direction when the chip reaches an end', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Move Happy up' }))

    await waitFor(() => {
      expect(active(emotionsSection())[0]).toBe('Happy')
    })
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('button', { name: 'Move Happy down' }),
      ).toHaveFocus()
    })
  })
})

describe('ManageChipsScreen: archiving and unarchiving', () => {
  it('archives a chip into an Archived group, announces it and moves focus to the section heading', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Archive Content' }))

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Archived (1)' }),
    ).toBeVisible()
    expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Hopeful'])
    expect(
      within(emotionsSection()).getByRole('heading', { level: 3, name: 'Archived (1)' }),
    ).toBeVisible()
    expect(
      within(emotionsSection()).queryByRole('button', { name: 'Unarchive Content' }),
    ).toBeNull()
    expect(announcement()).toBe('Archived Content.')
    expect(await db.chips.get('content')).toMatchObject({ hidden: true, label: 'Content' })
    await waitFor(() => {
      expect(
        within(emotionsSection()).getByRole('heading', { level: 2, name: 'Emotions' }),
      ).toHaveFocus()
    })
  })

  it('unarchives a chip in its old place, and the Archived heading goes away', async () => {
    await db.chips.update('happy', { hidden: true })
    await openScreen()
    await openArchived(emotionsSection())

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Unarchive Happy' }))

    await waitFor(() => {
      expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Hopeful', 'Content'])
    })
    expect(screen.queryByRole('heading', { name: 'Archived' })).not.toBeInTheDocument()
    expect(announcement()).toBe('Unarchived Happy.')
    await waitFor(() => {
      expect(within(emotionsSection()).getByRole('button', { name: 'Rename Happy' })).toHaveFocus()
    })
  })

  it('lists several archived chips under one heading', async () => {
    await db.chips.bulkUpdate([
      { key: 'content', changes: { hidden: true } },
      { key: 'hopeful', changes: { hidden: true } },
    ])
    await openScreen()
    await openArchived(emotionsSection())

    expect(archivedNames(emotionsSection())).toEqual(['Hopeful', 'Content'])
    expect(screen.getAllByRole('heading', { name: 'Archived' })).toHaveLength(1)
  })

  it('switches Archive off on the last active chip, and says why', async () => {
    await db.chips.bulkUpdate(
      ['calm', 'happy', 'grateful', 'hopeful'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await openScreen()

    const archive = within(emotionsSection()).getByRole('button', { name: 'Archive Content' })

    expect(archive).toBeDisabled()
    expect(archive).toHaveAccessibleDescription('At least one emotion must stay active.')
  })

  it('refuses, with a calm message, when the last chip was the only one left by another change', async () => {
    await openScreen()
    await db.chips.bulkUpdate(
      ['calm', 'happy', 'grateful', 'hopeful'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await waitFor(() => {
      expect(active(emotionsSection())).toEqual(['Content'])
    })

    expect(
      within(emotionsSection()).getByRole('button', { name: 'Archive Content' }),
    ).toBeDisabled()
  })
})

describe('ManageChipsScreen: when a change cannot be saved', () => {
  it('shows a calm message, leaves the list as it was and allows another try', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await openScreen()
    const put = vi.spyOn(db.chips, 'put').mockRejectedValue(new Error('disk full'))

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Archive Content' }))

    expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(
      'Your change could not be saved right now. Please try again.',
    )
    expect(active(emotionsSection())).toEqual(['Calm', 'Happy', 'Grateful', 'Hopeful', 'Content'])
    expect((await db.chips.get('content'))?.hidden).toBe(false)
    expect(within(emotionsSection()).getByRole('button', { name: 'Archive Content' })).toBeEnabled()

    put.mockRestore()
    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Archive Content' }))

    expect(
      await within(emotionsSection()).findByRole('button', { name: 'Archived (1)' }),
    ).toBeVisible()
    expect(within(emotionsSection()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps what was typed in the Add field when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await openScreen()
    vi.spyOn(db.chips, 'add').mockRejectedValue(new Error('disk full'))

    add(emotionsSection(), 'emotion', 'Yoga')

    expect(await within(emotionsSection()).findByRole('alert')).toHaveTextContent(
      'Your change could not be saved right now. Please try again.',
    )
    expect(within(emotionsSection()).getByRole('textbox', { name: 'New emotion' })).toHaveValue(
      'Yoga',
    )
    expect(active(emotionsSection())).toHaveLength(5)
  })
})

function rowOf(section: HTMLElement, label: string): HTMLElement {
  const row = within(section)
    .getByRole('button', { name: `Rename ${label}` })
    .closest('li')

  if (!row) {
    throw new Error(`There is no row for ${label}`)
  }

  return row
}

describe('ManageChipsScreen: the active row', () => {
  it('puts Rename and Archive side by side, and the two chevrons stacked in a column of their own', async () => {
    await openScreen()
    const row = rowOf(emotionsSection(), 'Happy')

    const rename = within(row).getByRole('button', { name: 'Rename Happy' })
    const archive = within(row).getByRole('button', { name: 'Archive Happy' })
    const up = within(row).getByRole('button', { name: 'Move Happy up' })
    const down = within(row).getByRole('button', { name: 'Move Happy down' })

    expect(rename.parentElement).toBe(archive.parentElement)
    expect(up.parentElement).toBe(down.parentElement)
    expect(up.parentElement).not.toBe(rename.parentElement)
    expect(up.compareDocumentPosition(down) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(rename.compareDocumentPosition(up) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the chevrons as icons only, each named after what it does and the chip', async () => {
    await openScreen()
    const row = rowOf(emotionsSection(), 'Grateful')

    for (const name of ['Move Grateful up', 'Move Grateful down']) {
      const chevron = within(row).getByRole('button', { name })

      expect(chevron.querySelector('svg')).not.toBeNull()
      expect(chevron).toHaveAccessibleName(name)
    }
    expect(within(row).queryByRole('button', { name: /^Move (up|down) / })).not.toBeInTheDocument()
  })

  it('names the first chip on a line of its own above its actions', async () => {
    await openScreen()
    const row = rowOf(emotionsSection(), 'Calm')
    const name = within(row).getByText('Calm', { selector: 'p' })
    const rename = within(row).getByRole('button', { name: 'Rename Calm' })

    expect(name.compareDocumentPosition(rename) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(name).not.toContainElement(rename)
  })
})

describe('ManageChipsScreen: the archived list', () => {
  it('shows each archived chip as a lean line with only its name and its Unarchive and Delete', async () => {
    await db.chips.bulkUpdate([
      { key: 'content', changes: { hidden: true } },
      { key: 'hopeful', changes: { hidden: true } },
    ])
    await openScreen()
    await openArchived(emotionsSection())

    const heading = within(emotionsSection()).getByRole('heading', { level: 3, name: 'Archived' })
    const list = heading.parentElement?.querySelector('ul')
    const rows = list ? within(list).getAllByRole('listitem') : []

    expect(rows).toHaveLength(2)
    for (const row of rows) {
      const buttons = within(row).getAllByRole('button')

      expect(buttons).toHaveLength(2)
      expect(buttons[0]).toHaveAccessibleName(/^Unarchive /)
      expect(buttons[1]).toHaveAccessibleName(/^Delete /)
      expect(within(row).queryByRole('button', { name: /^(Rename|Archive|Move) / })).toBeNull()
    }
    expect(rows[0]).toHaveTextContent(/^HopefulUnarchive HopefulDelete$/)
  })

  it('keeps a long name whole, next to its Unarchive action', async () => {
    const long = 'Abcdefghijklmnopqrstuvwx'

    await openScreen()
    add(emotionsSection(), 'emotion', long)
    fireEvent.click(
      await within(emotionsSection()).findByRole('button', { name: `Archive ${long}` }),
    )
    await openArchived(emotionsSection())

    const button = await within(emotionsSection()).findByRole('button', {
      name: `Unarchive ${long}`,
    })

    expect(button.closest('li')).toHaveTextContent(`${long}Unarchive ${long}`)
    expect(archivedNames(emotionsSection())).toEqual([long])
  })
})

describe('ManageChipsScreen: the words', () => {
  const OLD_WORDS = /\bhid(e|es|den|ing)\b|show(ing)? again/i

  it('says archive and unarchive in the buttons, the heading and the announcements, never hide', async () => {
    await openScreen()

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Archive Content' }))
    await openArchived(emotionsSection())
    await within(emotionsSection()).findByRole('button', { name: 'Unarchive Content' })

    expect(announcement()).toBe('Archived Content.')
    expect(
      within(emotionsSection()).getByRole('heading', { level: 3, name: 'Archived' }),
    ).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)

    fireEvent.click(within(emotionsSection()).getByRole('button', { name: 'Unarchive Content' }))
    await within(emotionsSection()).findByRole('button', { name: 'Rename Content' })

    expect(announcement()).toBe('Unarchived Content.')
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })

  it('explains the last active chip in words of its own, with no mention of hiding', async () => {
    await db.chips.bulkUpdate(
      ['calm', 'happy', 'grateful', 'hopeful'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await openScreen()

    expect(
      within(emotionsSection()).getByText('At least one emotion must stay active.'),
    ).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })

  it('says archived in the full-list message, and archive in the screen text', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: 25 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'emotion' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: false,
      })),
    )
    await openScreen()

    expect(within(emotionsSection()).getByText(/archived ones included/i)).toBeVisible()
    expect(screen.getByText(/archiving an emotion only stops it being offered/i)).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })
})
