import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import MoodList from '@/mood/MoodList'
import { LocationProbe } from '@tests/helpers/locationProbe'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 6, 30).getTime()
const FEELING = new Date(2026, 5, 10, 21, 0).getTime()

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

function sourceLines(): HTMLElement[] {
  return screen.queryAllByText(/^From /)
}

describe('the "From …" line on a mood card', () => {
  it('names a downtime entry', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })

    renderWithProviders(<MoodList />)

    expect(await screen.findByText('From Downtime · Gaming, 45 min')).toBeInTheDocument()
  })

  it('names a movement entry', async () => {
    const id = await db.movementEntries.add({ movedAt: WOKE, exercises: ['legDay', 'coreDay'] })
    await db.moodEntries.add({
      emotions: [{ emotion: 'content', intensity: 7 }],
      createdAt: FEELING,
      source: { tracker: 'movement', id },
    })

    renderWithProviders(<MoodList />)

    expect(await screen.findByText('From Movement · Leg day and Core day')).toBeInTheDocument()
  })

  it('names a sleep entry', async () => {
    const id = await db.sleepEntries.add({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE })
    await db.moodEntries.add({
      emotions: [{ emotion: 'anxious', intensity: 5 }],
      createdAt: FEELING,
      source: { tracker: 'sleep', id },
    })

    renderWithProviders(<MoodList />)

    expect(await screen.findByText('From Sleep · 7 h 30 min')).toBeInTheDocument()
  })

  it('sits on the card of the mood it belongs to, and no other', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'writing', minutes: 20 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: FEELING - HOUR,
    })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })

    renderWithProviders(<MoodList />)

    const [happy, calm] = await screen.findAllByRole('listitem')

    await screen.findByText('From Downtime · Writing, 20 min')
    expect(happy && within(happy).getByText(/^From Downtime/)).toBeInTheDocument()
    expect(calm && within(calm).queryByText(/^From /)).not.toBeInTheDocument()
  })

  it('is not shown on a mood without a source', async () => {
    await db.moodEntries.add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: FEELING,
      note: 'a quiet evening',
    })

    renderWithProviders(<MoodList />)

    expect(await screen.findByText('a quiet evening')).toBeInTheDocument()
    expect(sourceLines()).toHaveLength(0)
  })

  it('is not shown when the routine entry no longer exists, and the mood is unaffected', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      note: 'has a source',
      source: { tracker: 'downtime', id },
    })
    await db.moodEntries.add({
      emotions: [{ emotion: 'sad', intensity: 3 }],
      createdAt: FEELING - HOUR,
      note: 'lost its source',
      source: { tracker: 'downtime', id: 999 },
    })

    renderWithProviders(<MoodList />)

    // Waiting for the line that does exist means the missing one has been looked up as well.
    await screen.findByText('From Downtime · Gaming, 45 min')

    expect(sourceLines()).toHaveLength(1)
    expect(screen.getByText('lost its source')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('disappears by itself when the routine entry is deleted', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })
    renderWithProviders(<MoodList />)
    await screen.findByText('From Downtime · Gaming, 45 min')

    await db.downtimeEntries.delete(id)

    await waitFor(() => {
      expect(sourceLines()).toHaveLength(0)
    })
    expect(screen.getByText('Happy')).toBeInTheDocument()
  })

  it('follows the routine entry when it is changed', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })
    renderWithProviders(<MoodList />)
    await screen.findByText('From Downtime · Gaming, 45 min')

    await db.downtimeEntries.update(id, { minutes: 90 })

    expect(await screen.findByText('From Downtime · Gaming, 1 h 30 min')).toBeInTheDocument()
  })

  it('is not shown for a source that is not well formed, and the mood still is', async () => {
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: FEELING,
      note: 'still shown',
      source: { tracker: 'mood', id: 1 },
    })

    renderWithProviders(<MoodList />)

    expect(await screen.findByText('still shown')).toBeInTheDocument()
    expect(sourceLines()).toHaveLength(0)
  })
})

describe('the "See entry" link on a mood card', () => {
  it.each([
    ['downtime', 'Downtime', '/routine/downtime', 'Gaming, 45 min'],
    ['movement', 'Movement', '/routine/movement', 'Leg day and Core day'],
    ['sleep', 'Sleep', '/routine/sleep', '7 h 30 min'],
  ] as const)(
    'opens the %s screen, and is named after the entry it opens',
    async (tracker, label, path, description) => {
      const id =
        tracker === 'downtime'
          ? await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
          : tracker === 'movement'
            ? await db.movementEntries.add({ movedAt: WOKE, exercises: ['legDay', 'coreDay'] })
            : await db.sleepEntries.add({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE })
      await db.moodEntries.add({
        emotions: [{ emotion: 'happy', intensity: 8 }],
        createdAt: FEELING,
        source: { tracker, id },
      })

      renderWithProviders(<MoodList />)

      const link = await screen.findByRole('link', {
        name: `See the ${label} entry: ${description}`,
      })

      expect(link).toHaveAttribute('href', path)
      expect(link).toHaveTextContent('See entry')
    },
  )

  it('sits on the same row as the line, on the card it belongs to', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })
    await db.moodEntries.add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: FEELING - HOUR,
    })

    renderWithProviders(<MoodList />)

    const [happy, calm] = await screen.findAllByRole('listitem')

    await screen.findByText('From Downtime · Gaming, 45 min')
    expect(
      happy && within(happy).getByRole('link', { name: /^See the Downtime entry/ }),
    ).toBeVisible()
    expect(calm && within(calm).queryByRole('link')).not.toBeInTheDocument()
  })

  it('sends the request to land on that entry when it is followed', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })
    renderWithProviders(
      <>
        <MoodList />
        <LocationProbe />
      </>,
      '/mood',
    )

    fireEvent.click(await screen.findByRole('link', { name: /^See the Downtime entry/ }))

    expect(screen.getByTestId('pathname')).toHaveTextContent('/routine/downtime')
    expect(screen.getByTestId('history-note')).toHaveTextContent(`{"focusEntry":${String(id)}}`)
  })

  it('is never there without the line: no source, a missing entry or a bad source', async () => {
    await db.moodEntries.add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: FEELING,
      note: 'no source',
    })
    await db.moodEntries.add({
      emotions: [{ emotion: 'sad', intensity: 3 }],
      createdAt: FEELING - HOUR,
      note: 'source gone',
      source: { tracker: 'downtime', id: 999 },
    })
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING - 2 * HOUR,
      note: 'bad source',
      source: { tracker: 'mood', id: 1 },
    })

    renderWithProviders(<MoodList />)

    await screen.findByText('bad source')
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(sourceLines()).toHaveLength(0)
  })

  it('disappears together with the line when the routine entry is deleted', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.moodEntries.add({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: FEELING,
      source: { tracker: 'downtime', id },
    })
    renderWithProviders(<MoodList />)
    await screen.findByRole('link', { name: /^See the Downtime entry/ })

    await db.downtimeEntries.delete(id)

    await waitFor(() => {
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })
})
