import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { defaultChips } from '@/chips/defaults'
import { db } from '@/db/db'
import { resetChips } from '@tests/helpers/chips'
import { renderManageChips, switchToTab } from '@tests/helpers/manageChips'

const WHEN = new Date(2026, 5, 10, 9, 30).getTime()
const DEFAULT_NAMES = defaultChips(['emotion']).map((chip) => chip.label)

async function clearEntries(): Promise<void> {
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
}

beforeEach(async () => {
  await resetChips()
  await clearEntries()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetChips()
  await clearEntries()
})

async function openScreen(): Promise<void> {
  renderManageChips('Emotions')
  await screen.findByRole('region', { name: 'Emotions' })
}

function emotions(): HTMLElement {
  return screen.getByRole('region', { name: 'Emotions' })
}

function active(section: HTMLElement): string[] {
  return within(section)
    .queryAllByRole('button', { name: /^Rename / })
    .map((button) => button.textContent.replace(/^Rename\s*/, '').trim())
}

function announcement(): string {
  return screen.getByRole('status').textContent
}

function toggle(section: HTMLElement): HTMLElement {
  return within(section).getByRole('button', { name: /^Archived/ })
}

async function archiveInDb(...keys: string[]): Promise<void> {
  await db.chips.bulkUpdate(keys.map((key) => ({ key, changes: { hidden: true } })))
}

describe('the Emotions section', () => {
  it('is the third tab, and shows only its list, with the twelve defaults in order', async () => {
    await openScreen()

    const tabs = within(screen.getByRole('navigation', { name: 'Chip lists' })).getAllByRole('link')

    expect(tabs.map((tab) => tab.textContent)).toEqual(['Exercises', 'Activities', 'Emotions'])
    expect(screen.getAllByRole('region')).toHaveLength(1)
    expect(active(emotions())).toEqual(DEFAULT_NAMES)
    expect(active(emotions())).toHaveLength(12)
  })

  it('says it is for the emotions picked in Mood and Thoughts', async () => {
    await openScreen()

    expect(
      screen.getByText(/pick from in Movement, Downtime, Mood and Thoughts/i),
    ).toBeInTheDocument()
    expect(within(emotions()).getByRole('textbox', { name: 'New emotion' })).toBeInTheDocument()
  })

  it('adds an emotion at the end of its list, and announces it', async () => {
    await openScreen()

    fireEvent.change(within(emotions()).getByRole('textbox', { name: 'New emotion' }), {
      target: { value: 'Wistful' },
    })
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Add' }))

    expect(await within(emotions()).findByRole('button', { name: 'Rename Wistful' })).toBeVisible()
    expect(active(emotions()).at(-1)).toBe('Wistful')
    expect(announcement()).toBe('Added Wistful.')
    expect(await db.chips.where('list').equals('emotion').count()).toBe(13)
  })

  it('refuses a name another emotion has, ignoring case, but allows one only another list has', async () => {
    await openScreen()
    const field = within(emotions()).getByRole('textbox', { name: 'New emotion' })

    fireEvent.change(field, { target: { value: 'CALM' } })
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Add' }))

    expect(await within(emotions()).findByRole('alert')).toHaveTextContent(
      'There is already a chip with that name.',
    )

    fireEvent.change(field, { target: { value: 'Sport' } })
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Add' }))

    expect(await within(emotions()).findByRole('button', { name: 'Rename Sport' })).toBeVisible()
  })

  it('renames an emotion, and announces it', async () => {
    await openScreen()

    fireEvent.click(within(emotions()).getByRole('button', { name: 'Rename Calm' }))
    fireEvent.change(within(emotions()).getByRole('textbox', { name: 'Name of the emotion' }), {
      target: { value: 'Settled' },
    })
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Save' }))

    expect(await within(emotions()).findByRole('button', { name: 'Rename Settled' })).toBeVisible()
    expect(announcement()).toBe('Renamed to Settled.')
    expect(await db.chips.get('calm')).toMatchObject({ label: 'Settled', id: 'calm' })
  })

  it('moves an emotion with the chevrons, which are off at the ends', async () => {
    await openScreen()

    expect(within(emotions()).getByRole('button', { name: 'Move Calm up' })).toBeDisabled()
    expect(within(emotions()).getByRole('button', { name: 'Move Overwhelmed down' })).toBeDisabled()

    fireEvent.click(within(emotions()).getByRole('button', { name: 'Move Calm down' }))

    await waitFor(() => {
      expect(active(emotions()).slice(0, 2)).toEqual(['Happy', 'Calm'])
    })
    expect(announcement()).toBe('Moved Calm down.')
  })

  it('archives an emotion into the folded Archived list, with the count, and unarchives it in its old place', async () => {
    await openScreen()

    fireEvent.click(within(emotions()).getByRole('button', { name: 'Archive Lonely' }))

    expect(await within(emotions()).findByRole('button', { name: 'Archived (1)' })).toBeVisible()
    expect(active(emotions())).not.toContain('Lonely')
    expect(announcement()).toBe('Archived Lonely.')

    fireEvent.click(toggle(emotions()))
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Unarchive Lonely' }))

    await waitFor(() => {
      expect(active(emotions())).toEqual(DEFAULT_NAMES)
    })
    expect(announcement()).toBe('Unarchived Lonely.')
  })

  it('switches Archive off on the last active emotion, and says why', async () => {
    await archiveInDb(
      ...defaultChips(['emotion'])
        .slice(1)
        .map((chip) => chip.id),
    )
    await openScreen()

    const archive = within(emotions()).getByRole('button', { name: 'Archive Calm' })

    expect(archive).toBeDisabled()
    expect(archive).toHaveAccessibleDescription('At least one emotion must stay active.')
  })

  it('offers Delete on an archived emotion that no mood entry and no thought record uses', async () => {
    await archiveInDb('lonely')
    await openScreen()
    fireEvent.click(toggle(emotions()))

    expect(await within(emotions()).findByRole('button', { name: 'Delete Lonely' })).toBeVisible()
  })

  it.each([
    [
      'a mood entry',
      () =>
        db.moodEntries.add({ emotions: [{ emotion: 'lonely', intensity: 5 }], createdAt: WHEN }),
    ],
    [
      'a thought record',
      () =>
        db.thoughtRecords.add({
          emotions: [{ emotion: 'lonely', intensity: 5 }],
          thought: 't',
          belief: 5,
          createdAt: WHEN,
        }),
    ],
    [
      'the challenge of a thought record',
      () =>
        db.thoughtRecords.add({
          emotions: [{ emotion: 'sad', intensity: 5 }],
          thought: 't',
          belief: 5,
          createdAt: WHEN,
          challenge: { balanced: 'b', belief: 2, emotions: [{ emotion: 'lonely', intensity: 1 }] },
        }),
    ],
  ])(
    'offers no Delete on an archived emotion that %s uses, only Unarchive',
    async (_label, useIt) => {
      await useIt()
      await archiveInDb('lonely', 'angry')
      await openScreen()
      fireEvent.click(toggle(emotions()))

      expect(await within(emotions()).findByRole('button', { name: 'Delete Angry' })).toBeVisible()
      expect(within(emotions()).getByRole('button', { name: 'Unarchive Lonely' })).toBeVisible()
      expect(within(emotions()).queryByRole('button', { name: 'Delete Lonely' })).toBeNull()
    },
  )

  it('deletes an unused archived emotion after the question, and the name can be added again', async () => {
    await archiveInDb('lonely')
    await openScreen()
    fireEvent.click(toggle(emotions()))
    fireEvent.click(await within(emotions()).findByRole('button', { name: 'Delete Lonely' }))

    expect(within(emotions()).getByRole('group', { name: 'Delete Lonely' })).toHaveTextContent(
      'Delete this chip? This cannot be undone.',
    )

    fireEvent.click(within(emotions()).getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(within(emotions()).queryByRole('button', { name: /^Archived/ })).toBeNull()
    })
    expect(announcement()).toBe('Deleted Lonely.')
    expect(await db.chips.get('lonely')).toBeUndefined()

    fireEvent.change(within(emotions()).getByRole('textbox', { name: 'New emotion' }), {
      target: { value: 'lonely' },
    })
    fireEvent.click(within(emotions()).getByRole('button', { name: 'Add' }))

    expect(await within(emotions()).findByRole('button', { name: 'Rename lonely' })).toBeVisible()
  })

  it('takes Delete away once a mood entry starts using the archived emotion', async () => {
    await archiveInDb('lonely')
    await openScreen()
    fireEvent.click(toggle(emotions()))
    fireEvent.click(await within(emotions()).findByRole('button', { name: 'Delete Lonely' }))

    await db.moodEntries.add({ emotions: [{ emotion: 'lonely', intensity: 5 }], createdAt: WHEN })

    await waitFor(() => {
      expect(within(emotions()).queryByRole('group', { name: 'Delete Lonely' })).toBeNull()
    })
    expect(within(emotions()).queryByRole('button', { name: 'Delete Lonely' })).toBeNull()
    expect(await db.chips.get('lonely')).toBeDefined()
  })

  it('keeps its archived list folded, and the other lists have their own', async () => {
    await archiveInDb('lonely', 'sport')
    await openScreen()

    expect(toggle(emotions())).toHaveAccessibleName('Archived (1)')
    expect(within(emotions()).queryByRole('button', { name: /^Unarchive / })).toBeNull()

    await switchToTab('Exercises')

    expect(toggle(screen.getByRole('region', { name: 'Exercises' }))).toHaveAccessibleName(
      'Archived (1)',
    )
  })

  it('shows a calm message for the emotions when they cannot be read, while the rest stays', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.chips, 'where').mockImplementation(() => {
      throw new Error('storage failed')
    })

    renderManageChips('Emotions')

    expect(await screen.findAllByText(/could not be loaded right now/i)).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Manage chips' })).toBeInTheDocument()
  })
})
