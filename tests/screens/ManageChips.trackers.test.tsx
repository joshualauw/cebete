import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { deleteChip } from '@/chips/changes'
import { db } from '@/db/db'
import DowntimeForm from '@/downtime/DowntimeForm'
import MovementForm from '@/movement/MovementForm'
import { resetChips } from '@tests/helpers/chips'
import { renderWithChips, renderWithProviders } from '@tests/helpers/render'

const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await resetChips()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

afterEach(async () => {
  await resetChips()
})

function exercises(): HTMLElement {
  return screen.getByRole('region', { name: 'Exercises' })
}

function activities(): HTMLElement {
  return screen.getByRole('region', { name: 'Activities' })
}

async function openManage(tab: 'Exercises' | 'Activities' = 'Exercises'): Promise<void> {
  renderWithProviders(
    <App />,
    tab === 'Exercises' ? '/settings/chips/exercises' : '/settings/chips/activities',
  )
  await screen.findByRole('region', { name: tab })
}

/** Leaves the Manage chips screen for a tracker, the way the user would: through Routine. */
async function goToTracker(name: 'Movement' | 'Downtime'): Promise<void> {
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Routine' }),
  )
  fireEvent.click(await screen.findByRole('link', { name: name }))
  await screen.findByRole('heading', { level: 1, name })
}

function offered(role: 'checkbox' | 'radio'): string[] {
  const picker = within(screen.getByRole('group', { name: /what did you do/i }))

  return picker.getAllByRole(role).map((chip) => chip.closest('label')?.textContent ?? '')
}

async function openAddForm(role: 'checkbox' | 'radio'): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
  await within(await screen.findByRole('group', { name: /what did you do/i })).findAllByRole(role)
}

describe('adding a chip', () => {
  it('offers a new exercise in the Movement form, and a new activity in the Downtime form', async () => {
    await openManage()
    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'New exercise' }), {
      target: { value: 'Yoga' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Add' }))
    await within(exercises()).findByRole('button', { name: 'Rename Yoga' })
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Chip lists' })).getByRole('link', {
        name: 'Activities',
      }),
    )
    await screen.findByRole('region', { name: 'Activities' })
    fireEvent.change(within(activities()).getByRole('textbox', { name: 'New activity' }), {
      target: { value: 'Knitting' },
    })
    fireEvent.click(within(activities()).getByRole('button', { name: 'Add' }))
    await within(activities()).findByRole('button', { name: 'Rename Knitting' })

    await goToTracker('Movement')
    await openAddForm('checkbox')

    expect(offered('checkbox')).toEqual([
      'Full body',
      'Leg day',
      'Core day',
      'Jogging',
      'Sport',
      'Yoga',
    ])

    await goToTracker('Downtime')
    await openAddForm('radio')

    expect(offered('radio')).toEqual(['Reading', 'Gaming', 'Writing', 'Meditation', 'Knitting'])
  })

  it('lets an entry be saved with the new chip', async () => {
    await openManage()
    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'New exercise' }), {
      target: { value: 'Yoga' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Add' }))
    await within(exercises()).findByRole('button', { name: 'Rename Yoga' })

    await goToTracker('Movement')
    await openAddForm('checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Yoga' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('listitem')).toHaveTextContent('Yoga')
  })
})

describe('renaming a chip', () => {
  it('shows the new name on the form and on past entries', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['legDay', 'sport'] })
    await openManage()

    fireEvent.click(within(exercises()).getByRole('button', { name: 'Rename Leg day' }))
    fireEvent.change(within(exercises()).getByRole('textbox', { name: 'Name of the exercise' }), {
      target: { value: 'Squat day' },
    })
    fireEvent.click(within(exercises()).getByRole('button', { name: 'Save' }))
    await within(exercises()).findByRole('button', { name: 'Rename Squat day' })

    await goToTracker('Movement')

    expect(await screen.findByText('Squat day and Sport')).toBeInTheDocument()

    await openAddForm('checkbox')

    expect(offered('checkbox')).toContain('Squat day')
    expect(offered('checkbox')).not.toContain('Leg day')
  })
})

describe('moving a chip', () => {
  it('changes the order the Downtime form offers', async () => {
    await openManage('Activities')

    fireEvent.click(within(activities()).getByRole('button', { name: 'Move Reading down' }))
    await waitFor(() => {
      expect(within(activities()).getByRole('button', { name: 'Move Reading up' })).toBeEnabled()
    })

    await goToTracker('Downtime')
    await openAddForm('radio')

    expect(offered('radio')).toEqual(['Gaming', 'Reading', 'Writing', 'Meditation'])
  })
})

describe('archiving and unarchiving a chip', () => {
  it('stops offering an archived chip, keeps it on past entries, and offers it again when unarchived', async () => {
    await db.downtimeEntries.add({ doneAt: MOVED, activity: 'gaming', minutes: 45 })
    await openManage('Activities')

    fireEvent.click(within(activities()).getByRole('button', { name: 'Archive Gaming' }))
    await within(activities()).findByRole('button', { name: 'Archived (1)' })

    await goToTracker('Downtime')

    expect(await screen.findByRole('listitem')).toHaveTextContent('Gaming')

    await openAddForm('radio')

    expect(offered('radio')).toEqual(['Reading', 'Writing', 'Meditation'])

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: 'Settings',
      }),
    )
    fireEvent.click(await screen.findByRole('link', { name: 'Manage chips' }))
    fireEvent.click(
      await within(await screen.findByRole('navigation', { name: 'Chip lists' })).findByRole(
        'link',
        { name: 'Activities' },
      ),
    )
    const section = await screen.findByRole('region', { name: 'Activities' })

    fireEvent.click(await within(section).findByRole('button', { name: 'Archived (1)' }))
    fireEvent.click(await within(section).findByRole('button', { name: 'Unarchive Gaming' }))
    await within(activities()).findByRole('button', { name: 'Rename Gaming' })

    await goToTracker('Downtime')
    await openAddForm('radio')

    expect(offered('radio')).toEqual(['Reading', 'Gaming', 'Writing', 'Meditation'])
  })

  it('lets a past entry with an archived chip be edited, and keeps the chip', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'], note: 'before' })
    await db.chips.update('sport', { hidden: true })

    renderWithProviders(<App />, '/routine/movement')
    fireEvent.click(await screen.findByRole('button', { name: /^Edit the movement entry/ }))
    await screen.findByRole('checkbox', { name: 'Sport' })

    expect(screen.getByRole('checkbox', { name: 'Sport' })).toBeChecked()

    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value: 'after' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect((await db.movementEntries.toArray())[0]).toMatchObject({
        exercises: ['sport'],
        note: 'after',
      })
    })
  })
})

describe('a form that is already open', () => {
  it('keeps a chosen exercise on offer, and chosen, when it is archived elsewhere, so it can be taken back', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sport' }))

    // One change to two chips, so the renamed one shows when the list has settled.
    await db.chips.bulkUpdate([
      { key: 'sport', changes: { hidden: true } },
      { key: 'jogging', changes: { label: 'Running' } },
    ])
    await screen.findByRole('checkbox', { name: 'Running' })

    expect(screen.getByRole('checkbox', { name: 'Sport' })).toBeChecked()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Sport' }))

    // Taken back, an archived chip is no longer on offer.
    expect(screen.queryByRole('checkbox', { name: 'Sport' })).not.toBeInTheDocument()
  })

  it('keeps a chosen activity on offer when it is archived elsewhere', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')
    fireEvent.click(screen.getByRole('radio', { name: 'Gaming' }))

    await db.chips.update('gaming', { hidden: true })

    expect(await screen.findByRole('radio', { name: 'Gaming' })).toBeChecked()
  })

  it('does not offer an exercise that was archived before it was chosen', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')

    await db.chips.update('jogging', { hidden: true })

    await waitFor(() => {
      expect(offered('checkbox')).not.toContain('Jogging')
    })
  })

  it('shows a rename at once', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Leg day' }))

    await db.chips.update('legDay', { label: 'Squat day' })

    expect(await screen.findByRole('checkbox', { name: 'Squat day' })).toBeChecked()
  })
})

describe('a form that is already open when a chip is deleted', () => {
  async function deleteArchived(id: string): Promise<void> {
    await db.chips.update(id, { hidden: true })
    await deleteChip(id)
  }

  it('drops a chosen exercise that was deleted, and keeps the others chosen and savable', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sport' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Jogging' }))

    await deleteArchived('sport')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Sport' })).not.toBeInTheDocument()
    })
    expect(screen.getByRole('checkbox', { name: 'Jogging' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect((await db.movementEntries.toArray())[0]?.exercises).toEqual(['jogging'])
    })
  })

  it('is left with nothing chosen, and Save off, when the only chosen exercise was deleted', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sport' }))
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

    await deleteArchived('sport')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Sport' })).not.toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText(/choose what you did to save your entry/i)).toBeInTheDocument()
  })

  it('stops counting a deleted exercise towards the limit of three', async () => {
    await renderWithChips(<MovementForm onDone={() => undefined} />, 'checkbox')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Full body' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Leg day' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sport' }))
    expect(screen.getByRole('checkbox', { name: 'Core day' })).toBeDisabled()

    await deleteArchived('sport')

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Core day' })).toBeEnabled()
    })

    fireEvent.click(screen.getByRole('checkbox', { name: 'Core day' }))

    expect(screen.getByRole('checkbox', { name: 'Core day' })).toBeChecked()
  })

  it('drops a chosen activity that was deleted, leaving nothing chosen', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')
    fireEvent.click(screen.getByRole('radio', { name: 'Gaming' }))
    expect(screen.getByRole('radio', { name: 'Gaming' })).toBeChecked()

    await deleteArchived('gaming')

    await waitFor(() => {
      expect(screen.queryByRole('radio', { name: 'Gaming' })).not.toBeInTheDocument()
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value: '30' } })

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: 'Reading' }))

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it("keeps an edited entry's own exercise chosen, so the form never changes it behind the back", async () => {
    const id = await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })
    const saved = await db.movementEntries.get(id)

    if (!saved) {
      throw new Error('The entry was not saved')
    }
    await renderWithChips(<MovementForm entry={saved} onDone={() => undefined} />, 'checkbox')
    await db.chips.delete('sport')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Sport' })).not.toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose exercises from the list.')
    expect((await db.movementEntries.get(id))?.exercises).toEqual(['sport'])
  })
})
