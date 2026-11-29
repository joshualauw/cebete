import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { db } from '@/db/db'
import { addDowntimeEntry } from '@/downtime/repository'
import type { EmotionRating } from '@/mood/types'
import { addMovementEntry } from '@/movement/repository'
import { saveWithMood } from '@/routine/moodLink'
import { addSleepEntry } from '@/sleep/repository'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 6, 30).getTime()
const emotions: readonly EmotionRating[] = [
  { emotion: 'happy', intensity: 8 },
  { emotion: 'calm', intensity: 6 },
]

type Case = {
  readonly name: string
  readonly path: string
  readonly tracker: 'sleep' | 'movement' | 'downtime'
  /** Adds one entry with a note, with a mood or without. */
  readonly add: (withMood: boolean) => Promise<void>
  /** Text only that entry's card shows. */
  readonly cardText: string
}

const cases: readonly Case[] = [
  {
    name: 'Sleep',
    path: '/routine/sleep',
    tracker: 'sleep',
    cardText: 'a sleep note',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'sleep',
        save: () =>
          addSleepEntry({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE, note: 'a sleep note' }),
        momentOf: (entry) => entry.wakeTime,
        mood: withMood ? { kind: 'create', emotions } : { kind: 'none' },
      })
    },
  },
  {
    name: 'Movement',
    path: '/routine/movement',
    tracker: 'movement',
    cardText: 'a movement note',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'movement',
        save: () =>
          addMovementEntry({ movedAt: WOKE, exercises: ['sport'], note: 'a movement note' }),
        momentOf: (entry) => entry.movedAt,
        mood: withMood ? { kind: 'create', emotions } : { kind: 'none' },
      })
    },
  },
  {
    name: 'Downtime',
    path: '/routine/downtime',
    tracker: 'downtime',
    cardText: 'a downtime note',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'downtime',
        save: () =>
          addDowntimeEntry({
            doneAt: WOKE,
            activity: 'gaming',
            minutes: 45,
            note: 'a downtime note',
          }),
        momentOf: (entry) => entry.doneAt,
        mood: withMood ? { kind: 'create', emotions } : { kind: 'none' },
      })
    },
  },
]

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

function cardWith(text: string): HTMLElement {
  const card = screen.getByText(text).closest('li')

  if (!card) {
    throw new Error(`There is no card showing ${text}`)
  }

  return card
}

describe.each(cases)('the mood on a $name card', (testCase) => {
  it('shows the emotions with their ratings and a link, on a card that has a mood', async () => {
    await testCase.add(true)
    renderWithProviders(<App />, testCase.path)

    await screen.findByText(testCase.cardText)
    const card = cardWith(testCase.cardText)

    expect(await within(card).findByText('Happy', { exact: false })).toHaveTextContent(
      'Happy 8 out of 10',
    )
    expect(within(card).getByText('Calm', { exact: false })).toHaveTextContent('Calm 6 out of 10')
    expect(
      within(card).getByRole('link', { name: 'See the mood entry: Happy and Calm' }),
    ).toBeVisible()
  })

  it('shows nothing about a mood on a card that has none', async () => {
    await testCase.add(false)
    await db.moodEntries.add({ emotions, createdAt: WOKE })
    renderWithProviders(<App />, testCase.path)

    await screen.findByText(testCase.cardText)
    // Waiting for the live lookup to settle, with a mood that belongs to nobody in the table.
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(within(cardWith(testCase.cardText)).queryByText('Mood')).not.toBeInTheDocument()
    expect(within(cardWith(testCase.cardText)).queryByRole('link')).not.toBeInTheDocument()
  })

  it('loses the line by itself when the mood is deleted', async () => {
    await testCase.add(true)
    renderWithProviders(<App />, testCase.path)
    await screen.findByText(testCase.cardText)
    await within(cardWith(testCase.cardText)).findByText('Mood')

    await db.moodEntries.clear()

    await waitFor(() => {
      expect(within(cardWith(testCase.cardText)).queryByText('Mood')).not.toBeInTheDocument()
    })
  })

  it('opens the Mood screen on that mood, in view and focused, when "See mood" is followed', async () => {
    await testCase.add(true)
    await db.moodEntries.add({
      emotions: [{ emotion: 'sad', intensity: 2 }],
      createdAt: WOKE + HOUR,
      note: 'another mood',
    })
    renderWithProviders(<App />, testCase.path)
    await screen.findByText(testCase.cardText)

    fireEvent.click(
      await within(cardWith(testCase.cardText)).findByRole('link', {
        name: /^See the mood entry/,
      }),
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Mood' })).toBeInTheDocument()

    const target = (await screen.findByText('Happy')).closest('li')

    await waitFor(() => {
      expect(target).toHaveFocus()
    })
    expect(screen.getByText('Sad').closest('li')).not.toHaveFocus()

    const main = screen.getByRole('navigation', { name: 'Main' })

    expect(within(main).getByRole('link', { name: 'Mood' })).toHaveAttribute('aria-current', 'page')
    expect(within(main).getByRole('link', { name: 'Routine' })).not.toHaveAttribute('aria-current')
  })
})
