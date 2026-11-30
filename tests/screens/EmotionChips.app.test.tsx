import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import { deleteChip } from '@/chips/changes'
import { db } from '@/db/db'
import MoodForm from '@/mood/MoodForm'
import { thoughtRecordPath } from '@/navigation/paths'
import { addMoodEntry } from '@/mood/repository'
import ThoughtRecordFlow from '@/thoughts/ThoughtRecordFlow'
import { addThoughtRecord, saveThoughtChallenge } from '@/thoughts/repository'
import { backupText, currentTables } from '@tests/helpers/backup'
import { resetChips } from '@tests/helpers/chips'
import { renderWithEmotions, renderWithProviders } from '@tests/helpers/render'
import { newThought } from '@tests/helpers/thoughts'

async function clearEntries(): Promise<void> {
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
  await db.movementEntries.clear()
}

beforeEach(async () => {
  await resetChips()
  await clearEntries()
})

afterEach(async () => {
  await resetChips()
  await clearEntries()
})

function bar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Main' })
}

async function addEmotion(name: string): Promise<void> {
  await db.chips.add({
    id: `custom-${name.toLowerCase()}`,
    list: 'emotion',
    label: name,
    position: 12,
    hidden: false,
  })
}

/** The labels the emotion picker offers, in order. */
function offered(): string[] {
  const picker = within(screen.getByRole('group', { name: /how are you feeling/i }))

  return picker.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent ?? '')
}

async function seedRecord(): Promise<number> {
  const record = await addThoughtRecord(
    newThought({ emotions: [{ emotion: 'anxious', intensity: 8 }], thought: 'I will fail' }),
  )

  await saveThoughtChallenge(record.id, {
    balanced: 'I can cope',
    belief: 3,
    emotions: [{ emotion: 'anxious', intensity: 3 }],
  })

  return record.id
}

describe('an emotion added on the Manage chips screen', () => {
  it('can be chosen in the mood form, and shows on the saved entry', async () => {
    renderWithProviders(<App />, '/settings/chips/emotions')
    const section = await screen.findByRole('region', { name: 'Emotions' })

    fireEvent.change(within(section).getByRole('textbox', { name: 'New emotion' }), {
      target: { value: 'Wistful' },
    })
    fireEvent.click(within(section).getByRole('button', { name: 'Add' }))
    await within(section).findByRole('button', { name: 'Rename Wistful' })

    fireEvent.click(within(bar()).getByRole('link', { name: 'Mood' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Wistful' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await within(await screen.findByRole('listitem')).findByText('Wistful')).toBeVisible()
  })

  it('can be chosen in the thought record, at the step about feelings', async () => {
    await addEmotion('Wistful')

    renderWithProviders(<App />, '/thoughts')
    fireEvent.click(await screen.findByRole('button', { name: 'New thought record' }))
    fireEvent.click(screen.getByRole('button', { name: /^(Next|Skip)$/ }))

    expect(await screen.findByRole('checkbox', { name: 'Wistful' })).toBeInTheDocument()
  })

  it('can be chosen in the mood section of a routine form', async () => {
    await addEmotion('Wistful')

    renderWithProviders(<App />, '/routine/movement')
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Also log how I feel' }))

    expect(await screen.findByRole('checkbox', { name: 'Wistful' })).toBeInTheDocument()
  })

  it('is offered in the position the user gave it, among the others', async () => {
    await addEmotion('Wistful')
    await db.chips.update('custom-wistful', { position: 2.5 })

    await renderWithEmotions(<MoodForm onDone={() => undefined} />)

    expect(offered().slice(0, 5)).toEqual(['Calm', 'Happy', 'Grateful', 'Wistful', 'Hopeful'])
  })
})

describe('a renamed emotion', () => {
  async function renamed(): Promise<void> {
    await db.chips.update('calm', { label: 'Settled' })
    await db.chips.update('anxious', { label: 'Uneasy' })
  }

  it('shows its new name on past mood entries', async () => {
    await addMoodEntry({ emotions: [{ emotion: 'calm', intensity: 6 }] })
    await renamed()

    renderWithProviders(<App />, '/mood')

    expect(await within(await screen.findByRole('listitem')).findByText('Settled')).toBeVisible()
    expect(screen.queryByText('Calm')).not.toBeInTheDocument()
  })

  it('shows its new name on a thought record, in the feelings and in the challenge before and now', async () => {
    const id = await seedRecord()
    await renamed()

    renderWithProviders(<App />, thoughtRecordPath(id))

    const feelings = await screen.findAllByText('Uneasy')

    expect(feelings.length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText('Anxious')).not.toBeInTheDocument()
    expect((await screen.findAllByText('From 8 to 3 out of 10')).length).toBeGreaterThan(0)
  })

  it('shows its new name in the mood line of a routine card', async () => {
    const movementId = await db.movementEntries.add({
      movedAt: new Date(2026, 5, 10, 18, 30).getTime(),
      exercises: ['sport'],
    })
    await addMoodEntry({
      emotions: [{ emotion: 'calm', intensity: 6 }],
      source: { tracker: 'movement', id: movementId },
    })
    await renamed()

    renderWithProviders(<App />, '/routine/movement')

    expect(await screen.findByText(/Settled/)).toBeVisible()
    expect(
      await screen.findByRole('link', { name: /See the mood entry: Settled/ }),
    ).toBeInTheDocument()
  })

  it('shows its new name in the Home summary', async () => {
    await addMoodEntry({ emotions: [{ emotion: 'calm', intensity: 6 }] })
    await renamed()

    renderWithProviders(<App />, '/')

    const bars = await screen.findByRole('list', { name: 'Most frequent emotions' })

    expect(within(bars).getByText('Settled')).toBeVisible()
    expect(within(bars).queryByText('Calm')).toBeNull()
  })

  it('follows a rename that happens while the list is open', async () => {
    await addMoodEntry({ emotions: [{ emotion: 'calm', intensity: 6 }] })
    renderWithProviders(<App />, '/mood')
    await within(await screen.findByRole('listitem')).findByText('Calm')

    await db.chips.update('calm', { label: 'Settled' })

    expect(await within(screen.getByRole('listitem')).findByText('Settled')).toBeVisible()
  })
})

describe('an archived emotion', () => {
  beforeEach(async () => {
    await addMoodEntry({
      emotions: [
        { emotion: 'calm', intensity: 6 },
        { emotion: 'sad', intensity: 2 },
      ],
    })
    await db.chips.update('calm', { hidden: true })
  })

  it('is no longer offered in a new mood entry', async () => {
    await renderWithEmotions(<MoodForm onDone={() => undefined} />)

    expect(offered()).not.toContain('Calm')
    expect(offered()).toContain('Sad')
  })

  it('is no longer offered in the thought record', async () => {
    renderWithProviders(<App />, '/thoughts')
    fireEvent.click(await screen.findByRole('button', { name: 'New thought record' }))
    fireEvent.click(screen.getByRole('button', { name: /^(Next|Skip)$/ }))

    expect(await screen.findByRole('checkbox', { name: 'Sad' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Calm' })).not.toBeInTheDocument()
  })

  it('is still shown on the entries that used it', async () => {
    renderWithProviders(<App />, '/mood')

    expect(await within(await screen.findByRole('listitem')).findByText('Calm')).toBeVisible()
  })

  it('is still counted in the Home summary', async () => {
    renderWithProviders(<App />, '/')

    const bars = await screen.findByRole('list', { name: 'Most frequent emotions' })

    expect(within(bars).getByText('Calm')).toBeVisible()
    expect(within(bars).getByText('Sad')).toBeVisible()
  })

  it('stays on offer, chosen, when the entry that holds it is edited, and the edit can be saved', async () => {
    renderWithProviders(<App />, '/mood')
    fireEvent.click(await screen.findByRole('button', { name: /^Edit the .* entry from / }))

    const calm = await screen.findByRole('checkbox', { name: 'Calm' })

    expect(calm).toBeChecked()

    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'edited' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      expect((await db.moodEntries.toArray())[0]).toMatchObject({ note: 'edited' })
    })
    expect((await db.moodEntries.toArray())[0]?.emotions.map((rating) => rating.emotion)).toEqual([
      'calm',
      'sad',
    ])
  })
})

describe('the master decides the order', () => {
  it('orders the emotions the mood form offers, and the ties in the Home summary', async () => {
    await addMoodEntry({
      emotions: [
        { emotion: 'calm', intensity: 5 },
        { emotion: 'sad', intensity: 5 },
      ],
    })
    await db.chips.update('sad', { position: -1 })

    renderWithProviders(<App />, '/')
    const bars = await screen.findByRole('list', { name: 'Most frequent emotions' })

    expect(
      within(bars)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([expect.stringContaining('Sad'), expect.stringContaining('Calm')])

    await renderWithEmotions(<MoodForm onDone={() => undefined} />)

    expect(offered()[0]).toBe('Sad')
  })
})

describe('a form that is already open when an emotion is deleted', () => {
  async function deleteArchived(id: string): Promise<void> {
    await db.chips.update(id, { hidden: true })
    await deleteChip(id)
  }

  it('drops a chosen emotion from the mood form, with its rating, and keeps the others', async () => {
    await renderWithEmotions(<MoodForm onDone={() => undefined} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lonely' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calm' }))
    expect(screen.getByRole('slider', { name: 'Lonely intensity' })).toBeVisible()

    await deleteArchived('lonely')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Lonely' })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('slider', { name: 'Lonely intensity' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Calm' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('leaves the mood form with nothing chosen, and Save off, when the only emotion was deleted', async () => {
    await renderWithEmotions(<MoodForm onDone={() => undefined} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lonely' }))

    await deleteArchived('lonely')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Lonely' })).not.toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('stops counting a deleted emotion towards the limit of three', async () => {
    await renderWithEmotions(<MoodForm onDone={() => undefined} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calm' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Happy' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lonely' }))
    expect(screen.getByRole('checkbox', { name: 'Sad' })).toBeDisabled()

    await deleteArchived('lonely')

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Sad' })).toBeEnabled()
    })
  })

  it('drops it from the thought record flow too', async () => {
    renderWithProviders(<ThoughtRecordFlow onDone={() => undefined} />)
    fireEvent.click(screen.getByRole('button', { name: /^(Next|Skip)$/ }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Lonely' }))
    expect(await screen.findByRole('slider', { name: 'Lonely intensity' })).toBeVisible()

    await deleteArchived('lonely')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Lonely' })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('slider', { name: 'Lonely intensity' })).not.toBeInTheDocument()
  })

  it("keeps an edited entry's own emotions, so the form never changes them behind the back", async () => {
    const saved = await addMoodEntry({ emotions: [{ emotion: 'lonely', intensity: 5 }] })
    const entry = await db.moodEntries.get(saved.id)

    if (!entry) {
      throw new Error('The entry was not saved')
    }
    await renderWithEmotions(<MoodForm entry={entry} onDone={() => undefined} />)
    await db.chips.delete('lonely')

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Lonely' })).not.toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose emotions from the list.')
    expect((await db.moodEntries.get(saved.id))?.emotions).toEqual([
      { emotion: 'lonely', intensity: 5 },
    ])
  })
})

describe('a backup made before emotions were chips, once restored', () => {
  it('shows every emotion in the entries and records with the right name', async () => {
    const WHEN = new Date(2026, 5, 10, 9, 30).getTime()
    const mood = [{ id: 1, emotions: [{ emotion: 'hopeful', intensity: 6 }], createdAt: WHEN }]
    const record = [
      {
        id: 1,
        emotions: [{ emotion: 'anxious', intensity: 7 }],
        thought: 'I will fail',
        belief: 8,
        createdAt: WHEN,
        challenge: {
          balanced: 'I can cope',
          belief: 3,
          emotions: [{ emotion: 'anxious', intensity: 3 }],
        },
      },
    ]
    const tables = currentTables(mood, record)

    delete tables.chips
    await restoreBackup(parseBackup(backupText({ version: 8, tables })))

    const first = renderWithProviders(<App />, '/mood')

    expect(await within(await screen.findByRole('listitem')).findByText('Hopeful')).toBeVisible()
    first.unmount()

    renderWithProviders(<App />, thoughtRecordPath(1))

    expect((await screen.findAllByText('Anxious')).length).toBeGreaterThanOrEqual(2)
  })
})
