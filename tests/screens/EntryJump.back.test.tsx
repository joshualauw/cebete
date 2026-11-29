import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { db } from '@/db/db'
import { addDowntimeEntry } from '@/downtime/repository'
import type { EmotionRating } from '@/mood/types'
import { addMovementEntry } from '@/movement/repository'
import { saveWithMood } from '@/routine/moodLink'
import { addSleepEntry } from '@/sleep/repository'
import { LocationProbe } from '@tests/helpers/locationProbe'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const BASE = new Date(2026, 5, 1, 7, 0).getTime()
const happy: readonly EmotionRating[] = [{ emotion: 'happy', intensity: 8 }]

type Case = {
  readonly name: string
  readonly path: string
  readonly heading: string
  /** Adds an entry with a mood, plus two others without one, and gives the text of each card. */
  readonly seed: () => Promise<{ linked: string; others: readonly string[] }>
}

const cases: readonly Case[] = [
  {
    name: 'Sleep',
    path: '/routine/sleep',
    heading: 'Sleep',
    seed: async () => {
      for (const [index, note] of ['plain night one', 'plain night two'].entries()) {
        const wake = BASE + index * DAY
        await addSleepEntry({ bedTime: wake - 8 * HOUR, wakeTime: wake, note })
      }
      const wake = BASE + 2 * DAY
      await saveWithMood({
        tracker: 'sleep',
        save: () =>
          addSleepEntry({ bedTime: wake - 8 * HOUR, wakeTime: wake, note: 'linked night' }),
        momentOf: (entry) => entry.wakeTime,
        mood: { kind: 'create', emotions: happy },
      })

      return { linked: 'linked night', others: ['plain night one', 'plain night two'] }
    },
  },
  {
    name: 'Movement',
    path: '/routine/movement',
    heading: 'Movement',
    seed: async () => {
      await addMovementEntry({ movedAt: BASE, exercises: ['jogging'] })
      await addMovementEntry({ movedAt: BASE + DAY, exercises: ['sport'] })
      await saveWithMood({
        tracker: 'movement',
        save: () => addMovementEntry({ movedAt: BASE + 2 * DAY, exercises: ['legDay'] }),
        momentOf: (entry) => entry.movedAt,
        mood: { kind: 'create', emotions: happy },
      })

      return { linked: 'Leg day', others: ['Jogging', 'Sport'] }
    },
  },
  {
    name: 'Downtime',
    path: '/routine/downtime',
    heading: 'Downtime',
    seed: async () => {
      await addDowntimeEntry({ doneAt: BASE, activity: 'reading', minutes: 20 })
      await addDowntimeEntry({ doneAt: BASE + DAY, activity: 'writing', minutes: 30 })
      await saveWithMood({
        tracker: 'downtime',
        save: () => addDowntimeEntry({ doneAt: BASE + 2 * DAY, activity: 'gaming', minutes: 45 }),
        momentOf: (entry) => entry.doneAt,
        mood: { kind: 'create', emotions: happy },
      })

      return { linked: 'Gaming', others: ['Reading', 'Writing'] }
    },
  },
]

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

function BackButton(): ReactElement {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() => {
        void navigate(-1)
      }}
    >
      Go back
    </button>
  )
}

function cardWith(text: string): HTMLElement {
  const card = screen.getByText(text).closest('li')

  if (!card) {
    throw new Error(`There is no card showing ${text}`)
  }

  return card
}

describe.each(cases)('jumping from a mood to its $name entry', (testCase) => {
  it('opens the screen with that entry in view and focused, and Routine current in the bar', async () => {
    const { linked, others } = await testCase.seed()
    renderWithProviders(<App />, '/mood')

    fireEvent.click(await screen.findByRole('link', { name: /^See the .* entry/ }))

    expect(
      await screen.findByRole('heading', { level: 1, name: testCase.heading }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(cardWith(linked)).toHaveFocus()
    })
    for (const other of others) {
      expect(cardWith(other)).not.toHaveFocus()
    }

    const main = screen.getByRole('navigation', { name: 'Main' })

    expect(within(main).getByRole('link', { name: 'Routine' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(main).getByRole('link', { name: 'Mood' })).not.toHaveAttribute('aria-current')
  })

  it('returns to where the user was on Back, without jumping, and a reload would not jump either', async () => {
    await testCase.seed()
    renderWithProviders(
      <>
        <App />
        <BackButton />
        <LocationProbe />
      </>,
      '/mood',
    )

    fireEvent.click(await screen.findByRole('link', { name: /^See the .* entry/ }))
    await screen.findByRole('heading', { level: 1, name: testCase.heading })

    // The request is gone from the history entry, which is what a reload would load.
    await waitFor(() => {
      expect(screen.getByTestId('history-note')).toHaveTextContent('null')
    })
    expect(screen.getByTestId('pathname')).toHaveTextContent(testCase.path)

    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Mood' })).toBeInTheDocument()
    expect(screen.getByTestId('pathname')).toHaveTextContent('/mood')
    for (const card of await screen.findAllByRole('listitem')) {
      expect(card).not.toHaveFocus()
    }
  })

  it('leaves the mood without the line and the link once the entry is deleted', async () => {
    const { linked } = await testCase.seed()
    renderWithProviders(<App />, testCase.path)
    await screen.findByText(linked)

    fireEvent.click(within(cardWith(linked)).getByRole('button', { name: /^Delete the .* entry/ }))
    await screen.findByRole('checkbox', { name: 'Also delete the mood entry' })
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => {
      expect(screen.queryByText(linked)).not.toBeInTheDocument()
    })

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Mood' }),
    )

    expect(await screen.findByText('Happy')).toBeInTheDocument()
    expect(screen.queryByText(/^From /)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^See the .* entry/ })).not.toBeInTheDocument()
  })
})
