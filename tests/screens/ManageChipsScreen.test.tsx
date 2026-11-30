import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'
import { renderManageChips, switchToTab } from '@tests/helpers/manageChips'

beforeEach(async () => {
  await resetChips()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetChips()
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

  it('shows the exercises first and the activities on their own tab, each with its defaults in order', async () => {
    await openScreen()

    expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging', 'Sport'])
    expect(screen.queryByRole('region', { name: 'Activities' })).not.toBeInTheDocument()

    await switchToTab('Activities')

    expect(active(activities())).toEqual(['Reading', 'Gaming', 'Writing', 'Meditation'])
  })

  it('has no Archived heading while nothing is archived', async () => {
    await openScreen()

    expect(screen.queryByRole('heading', { name: 'Archived' })).not.toBeInTheDocument()
  })

  it('shows nothing while the chips are loading', () => {
    renderManageChips()

    expect(screen.queryByRole('region', { name: 'Exercises' })).not.toBeInTheDocument()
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

    add(exercises(), 'exercise', 'Yoga')

    expect(await within(exercises()).findByRole('button', { name: 'Rename Yoga' })).toBeVisible()
    expect(active(exercises()).at(-1)).toBe('Yoga')
    expect(within(exercises()).getByRole('textbox', { name: 'New exercise' })).toHaveValue('')
    await waitFor(() => {
      expect(within(exercises()).getByRole('textbox', { name: 'New exercise' })).toHaveFocus()
    })
    expect(announcement()).toBe('Added Yoga.')
    expect(await db.chips.where('list').equals('exercise').count()).toBe(6)
  })

  it('adds to the activities without touching the exercises', async () => {
    await openScreen('Activities')

    add(activities(), 'activity', 'Knitting')

    await within(activities()).findByRole('button', { name: 'Rename Knitting' })
    await switchToTab('Exercises')
    expect(active(exercises())).toHaveLength(5)
  })

  it.each([
    ['an empty name', '', 'Type a name for the chip.'],
    ['a name that is too long', 'x'.repeat(25), 'A name can be at most 24 characters.'],
    ['a name that is already used', 'leg day', 'There is already a chip with that name.'],
  ])(
    'refuses %s, explains it, keeps what was typed and adds nothing',
    async (_label, name, message) => {
      await openScreen()

      add(exercises(), 'exercise', name)

      expect(await within(exercises()).findByRole('alert')).toHaveTextContent(message)
      expect(within(exercises()).getByRole('textbox', { name: 'New exercise' })).toHaveValue(name)
      expect(await db.chips.where('list').equals('exercise').count()).toBe(5)
    },
  )

  it('switches Add off and says why when the list is full, archived chips counting', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: 25 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'exercise' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: index % 2 === 0,
      })),
    )

    await openScreen()

    expect(within(exercises()).getByRole('button', { name: 'Add' })).toBeDisabled()
    expect(within(exercises()).getByRole('textbox', { name: 'New exercise' })).toBeDisabled()
    expect(within(exercises()).getByText(/this list is full/i)).toBeInTheDocument()

    await switchToTab('Activities')

    expect(within(activities()).getByRole('button', { name: 'Add' })).toBeEnabled()
  })
})

describe('ManageChipsScreen: renaming', () => {
  it('renames a chip, announces it, and gives focus back to its Rename action', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Leg day' }))

    const field = within(exercises()).getByRole('textbox', { name: 'Name of the exercise' })

    expect(field).toHaveValue('Leg day')
    expect(field).toHaveFocus()

    fireEvent.change(field, { target: { value: '  Squat day ' } })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))

    expect(
      await within(exercises()).findByRole('button', { name: 'Rename Squat day' }),
    ).toHaveFocus()
    expect(active(exercises())).toEqual(['Full body', 'Squat day', 'Core day', 'Jogging', 'Sport'])
    expect(announcement()).toBe('Renamed to Squat day.')
    expect(await db.chips.get('legDay')).toMatchObject({ label: 'Squat day', position: 1 })
  })

  it('refuses a name already used, keeps what was typed and the old name, and lets the user cancel', async () => {
    await openScreen()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Leg day' }))

    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'Name of the exercise' }), {
      target: { value: 'CORE DAY' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))

    expect(await within(exercises()).findByRole('alert')).toHaveTextContent(
      'There is already a chip with that name.',
    )
    expect(within(exercises()).getByRole('textbox', { name: 'Name of the exercise' })).toHaveValue(
      'CORE DAY',
    )

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Cancel' }))

    expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging', 'Sport'])
    expect((await db.chips.get('legDay'))?.label).toBe('Leg day')
    expect(within(exercises()).getByRole('button', { name: 'Rename Leg day' })).toHaveFocus()
  })

  it('refuses an empty name and a name that is too long', async () => {
    await openScreen()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Sport' }))
    const field = within(exercises()).getByRole('textbox', { name: 'Name of the exercise' })

    fireEvent.change(field, { target: { value: '   ' } })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))
    expect(await within(exercises()).findByRole('alert')).toHaveTextContent(
      'Type a name for the chip.',
    )

    fireEvent.change(field, { target: { value: 'x'.repeat(25) } })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(within(exercises()).getByRole('alert')).toHaveTextContent(/at most 24 characters/i)
    })
  })

  it('closes without a change when Escape is pressed', async () => {
    await openScreen()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Sport' }))

    fireEvent.keyDown(within(exercises()).getByRole('textbox', { name: 'Name of the exercise' }), {
      key: 'Escape',
    })

    expect(within(exercises()).getByRole('button', { name: 'Rename Sport' })).toBeInTheDocument()
    expect(announcement()).toBe('')
  })

  it('lets a chip be renamed to its own name or to the same name in another case', async () => {
    await openScreen()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Sport' }))

    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'Name of the exercise' }), {
      target: { value: 'SPORT' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))

    expect(await within(exercises()).findByRole('button', { name: 'Rename SPORT' })).toBeVisible()
  })
})

describe('ManageChipsScreen: moving', () => {
  it('moves a chip down, announces it, and keeps focus on the same action', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Move Full body down' }))

    await waitFor(() => {
      expect(active(exercises())).toEqual(['Leg day', 'Full body', 'Core day', 'Jogging', 'Sport'])
    })
    expect(announcement()).toBe('Moved Full body down.')
    expect(within(exercises()).getByRole('button', { name: 'Move Full body down' })).toHaveFocus()
    expect((await db.chips.get('fullBody'))?.position).toBe(1)
  })

  it('moves a chip up', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Move Sport up' }))

    await waitFor(() => {
      expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Sport', 'Jogging'])
    })
    expect(announcement()).toBe('Moved Sport up.')
  })

  it('switches the up chevron off on the first chip and the down chevron off on the last', async () => {
    await openScreen()

    expect(within(exercises()).getByRole('button', { name: 'Move Full body up' })).toBeDisabled()
    expect(within(exercises()).getByRole('button', { name: 'Move Sport down' })).toBeDisabled()
    expect(within(exercises()).getByRole('button', { name: 'Move Full body down' })).toBeEnabled()
  })

  it('moves focus to the other direction when the chip reaches an end', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Move Leg day up' }))

    await waitFor(() => {
      expect(active(exercises())[0]).toBe('Leg day')
    })
    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Move Leg day down' })).toHaveFocus()
    })
  })
})

describe('ManageChipsScreen: archiving and unarchiving', () => {
  it('archives a chip into an Archived group, announces it and moves focus to the section heading', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Archive Sport' }))

    expect(await within(exercises()).findByRole('button', { name: 'Archived (1)' })).toBeVisible()
    expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging'])
    expect(
      within(exercises()).getByRole('heading', { level: 3, name: 'Archived (1)' }),
    ).toBeVisible()
    expect(within(exercises()).queryByRole('button', { name: 'Unarchive Sport' })).toBeNull()
    expect(announcement()).toBe('Archived Sport.')
    expect(await db.chips.get('sport')).toMatchObject({ hidden: true, label: 'Sport' })
    await waitFor(() => {
      expect(
        within(exercises()).getByRole('heading', { level: 2, name: 'Exercises' }),
      ).toHaveFocus()
    })
  })

  it('unarchives a chip in its old place, and the Archived heading goes away', async () => {
    await db.chips.update('legDay', { hidden: true })
    await openScreen()
    await openArchived(exercises())

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Unarchive Leg day' }))

    await waitFor(() => {
      expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging', 'Sport'])
    })
    expect(screen.queryByRole('heading', { name: 'Archived' })).not.toBeInTheDocument()
    expect(announcement()).toBe('Unarchived Leg day.')
    await waitFor(() => {
      expect(within(exercises()).getByRole('button', { name: 'Rename Leg day' })).toHaveFocus()
    })
  })

  it('lists several archived chips under one heading', async () => {
    await db.chips.bulkUpdate([
      { key: 'sport', changes: { hidden: true } },
      { key: 'jogging', changes: { hidden: true } },
    ])
    await openScreen()
    await openArchived(exercises())

    expect(archivedNames(exercises())).toEqual(['Jogging', 'Sport'])
    expect(screen.getAllByRole('heading', { name: 'Archived' })).toHaveLength(1)
  })

  it('switches Archive off on the last active chip, and says why', async () => {
    await db.chips.bulkUpdate(
      ['fullBody', 'legDay', 'coreDay', 'jogging'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await openScreen()

    const archive = within(exercises()).getByRole('button', { name: 'Archive Sport' })

    expect(archive).toBeDisabled()
    expect(archive).toHaveAccessibleDescription('At least one exercise must stay active.')

    await switchToTab('Activities')

    expect(within(activities()).getByRole('button', { name: 'Archive Reading' })).toBeEnabled()
  })

  it('refuses, with a calm message, when the last chip was the only one left by another change', async () => {
    await openScreen()
    await db.chips.bulkUpdate(
      ['fullBody', 'legDay', 'coreDay', 'jogging'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await waitFor(() => {
      expect(active(exercises())).toEqual(['Sport'])
    })

    expect(within(exercises()).getByRole('button', { name: 'Archive Sport' })).toBeDisabled()
  })
})

describe('ManageChipsScreen: when a change cannot be saved', () => {
  it('shows a calm message, leaves the list as it was and allows another try', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await openScreen()
    const put = vi.spyOn(db.chips, 'put').mockRejectedValue(new Error('disk full'))

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Archive Sport' }))

    expect(await within(exercises()).findByRole('alert')).toHaveTextContent(
      'Your change could not be saved right now. Please try again.',
    )
    expect(active(exercises())).toEqual(['Full body', 'Leg day', 'Core day', 'Jogging', 'Sport'])
    expect((await db.chips.get('sport'))?.hidden).toBe(false)
    expect(within(exercises()).getByRole('button', { name: 'Archive Sport' })).toBeEnabled()

    put.mockRestore()
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Archive Sport' }))

    expect(await within(exercises()).findByRole('button', { name: 'Archived (1)' })).toBeVisible()
    expect(within(exercises()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps what was typed in the Add field when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await openScreen()
    vi.spyOn(db.chips, 'add').mockRejectedValue(new Error('disk full'))

    add(exercises(), 'exercise', 'Yoga')

    expect(await within(exercises()).findByRole('alert')).toHaveTextContent(
      'Your change could not be saved right now. Please try again.',
    )
    expect(within(exercises()).getByRole('textbox', { name: 'New exercise' })).toHaveValue('Yoga')
    expect(active(exercises())).toHaveLength(5)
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
    const row = rowOf(exercises(), 'Leg day')

    const rename = within(row).getByRole('button', { name: 'Rename Leg day' })
    const archive = within(row).getByRole('button', { name: 'Archive Leg day' })
    const up = within(row).getByRole('button', { name: 'Move Leg day up' })
    const down = within(row).getByRole('button', { name: 'Move Leg day down' })

    expect(rename.parentElement).toBe(archive.parentElement)
    expect(up.parentElement).toBe(down.parentElement)
    expect(up.parentElement).not.toBe(rename.parentElement)
    expect(up.compareDocumentPosition(down) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(rename.compareDocumentPosition(up) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the chevrons as icons only, each named after what it does and the chip', async () => {
    await openScreen()
    const row = rowOf(exercises(), 'Core day')

    for (const name of ['Move Core day up', 'Move Core day down']) {
      const chevron = within(row).getByRole('button', { name })

      expect(chevron.querySelector('svg')).not.toBeNull()
      expect(chevron).toHaveAccessibleName(name)
    }
    expect(within(row).queryByRole('button', { name: /^Move (up|down) / })).not.toBeInTheDocument()
  })

  it('names the first chip on a line of its own above its actions', async () => {
    await openScreen()
    const row = rowOf(exercises(), 'Full body')
    const name = within(row).getByText('Full body', { selector: 'p' })
    const rename = within(row).getByRole('button', { name: 'Rename Full body' })

    expect(name.compareDocumentPosition(rename) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(name).not.toContainElement(rename)
  })
})

describe('ManageChipsScreen: the archived list', () => {
  it('shows each archived chip as a lean line with only its name and its Unarchive and Delete', async () => {
    await db.chips.bulkUpdate([
      { key: 'sport', changes: { hidden: true } },
      { key: 'jogging', changes: { hidden: true } },
    ])
    await openScreen()
    await openArchived(exercises())

    const heading = within(exercises()).getByRole('heading', { level: 3, name: 'Archived' })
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
    expect(rows[0]).toHaveTextContent(/^JoggingUnarchive JoggingDelete$/)
  })

  it('keeps a long name whole, next to its Unarchive action', async () => {
    const long = 'Abcdefghijklmnopqrstuvwx'

    await openScreen()
    add(exercises(), 'exercise', long)
    fireEvent.click(await within(exercises()).findByRole('button', { name: `Archive ${long}` }))
    await openArchived(exercises())

    const button = await within(exercises()).findByRole('button', { name: `Unarchive ${long}` })

    expect(button.closest('li')).toHaveTextContent(`${long}Unarchive ${long}`)
    expect(archivedNames(exercises())).toEqual([long])
  })

  it('also keeps the archived chips of one list apart from the other', async () => {
    await db.chips.update('gaming', { hidden: true })
    await openScreen('Activities')
    await openArchived(activities())

    expect(archivedNames(activities())).toEqual(['Gaming'])

    await switchToTab('Exercises')

    expect(archivedNames(exercises())).toEqual([])
    expect(within(exercises()).queryByRole('button', { name: /^Archived/ })).toBeNull()
  })
})

describe('ManageChipsScreen: the words', () => {
  const OLD_WORDS = /\bhid(e|es|den|ing)\b|show(ing)? again/i

  it('says archive and unarchive in the buttons, the heading and the announcements, never hide', async () => {
    await openScreen()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Archive Sport' }))
    await openArchived(exercises())
    await within(exercises()).findByRole('button', { name: 'Unarchive Sport' })

    expect(announcement()).toBe('Archived Sport.')
    expect(within(exercises()).getByRole('heading', { level: 3, name: 'Archived' })).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Unarchive Sport' }))
    await within(exercises()).findByRole('button', { name: 'Rename Sport' })

    expect(announcement()).toBe('Unarchived Sport.')
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })

  it('explains the last active chip in words of its own, with no mention of hiding', async () => {
    await db.chips.bulkUpdate(
      ['fullBody', 'legDay', 'coreDay', 'jogging'].map((key) => ({
        key,
        changes: { hidden: true },
      })),
    )
    await openScreen()

    expect(within(exercises()).getByText('At least one exercise must stay active.')).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })

  it('says archived in the full-list message, and archive in the screen text', async () => {
    await db.chips.bulkAdd(
      Array.from({ length: 25 }, (_unused, index) => ({
        id: `extra-${String(index)}`,
        list: 'exercise' as const,
        label: `Extra ${String(index)}`,
        position: 10 + index,
        hidden: false,
      })),
    )
    await openScreen()

    expect(within(exercises()).getByText(/archived ones included/i)).toBeVisible()
    expect(screen.getByText(/archiving a chip only stops it being offered/i)).toBeVisible()
    expect(document.body.textContent).not.toMatch(OLD_WORDS)
  })
})
