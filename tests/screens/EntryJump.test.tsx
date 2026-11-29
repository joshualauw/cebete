import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import { addDowntimeEntry } from '@/downtime/repository'
import { focusEntryRequest } from '@/navigation/focusEntry'
import { addMoodEntry } from '@/mood/repository'
import { addMovementEntry } from '@/movement/repository'
import DowntimeScreen from '@/screens/DowntimeScreen'
import MoodScreen from '@/screens/MoodScreen'
import MovementScreen from '@/screens/MovementScreen'
import SleepScreen from '@/screens/SleepScreen'
import { addSleepEntry } from '@/sleep/repository'
import { LocationProbe } from '@tests/helpers/locationProbe'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const BASE = new Date(2026, 5, 1, 7, 0).getTime()

type Case = {
  readonly name: string
  readonly path: string
  readonly screen: () => ReactElement
  /** Adds three entries, oldest first, and gives the ids and the text each card shows. */
  readonly seed: () => Promise<readonly { id: number; text: string }[]>
  readonly editName: RegExp
}

const cases: readonly Case[] = [
  {
    name: 'Mood',
    path: '/mood',
    screen: () => <MoodScreen />,
    editName: /^Edit the .* entry/,
    seed: async () => {
      const first = await addMoodEntry({
        emotions: [{ emotion: 'calm', intensity: 4 }],
        createdAt: BASE,
      })
      const second = await addMoodEntry({
        emotions: [{ emotion: 'sad', intensity: 3 }],
        createdAt: BASE + DAY,
      })
      const third = await addMoodEntry({
        emotions: [{ emotion: 'happy', intensity: 8 }],
        createdAt: BASE + 2 * DAY,
      })

      return [
        { id: first.id, text: 'Calm' },
        { id: second.id, text: 'Sad' },
        { id: third.id, text: 'Happy' },
      ]
    },
  },
  {
    name: 'Sleep',
    path: '/routine/sleep',
    screen: () => <SleepScreen />,
    editName: /^Edit the sleep entry/,
    seed: async () => {
      const ids: number[] = []

      for (const [index, note] of ['night one', 'night two', 'night three'].entries()) {
        const wake = BASE + index * DAY
        ids.push((await addSleepEntry({ bedTime: wake - 8 * HOUR, wakeTime: wake, note })).id)
      }

      return ids.map((id, index) => ({
        id,
        text: ['night one', 'night two', 'night three'][index] ?? '',
      }))
    },
  },
  {
    name: 'Movement',
    path: '/routine/movement',
    screen: () => <MovementScreen />,
    editName: /^Edit the movement entry/,
    seed: async () => {
      const first = await addMovementEntry({ movedAt: BASE, exercises: ['jogging'] })
      const second = await addMovementEntry({ movedAt: BASE + DAY, exercises: ['legDay'] })
      const third = await addMovementEntry({ movedAt: BASE + 2 * DAY, exercises: ['sport'] })

      return [
        { id: first.id, text: 'Jogging' },
        { id: second.id, text: 'Leg day' },
        { id: third.id, text: 'Sport' },
      ]
    },
  },
  {
    name: 'Downtime',
    path: '/routine/downtime',
    screen: () => <DowntimeScreen />,
    editName: /^Edit the downtime entry/,
    seed: async () => {
      const first = await addDowntimeEntry({ doneAt: BASE, activity: 'reading', minutes: 20 })
      const second = await addDowntimeEntry({
        doneAt: BASE + DAY,
        activity: 'gaming',
        minutes: 45,
      })
      const third = await addDowntimeEntry({
        doneAt: BASE + 2 * DAY,
        activity: 'writing',
        minutes: 30,
      })

      return [
        { id: first.id, text: 'Reading' },
        { id: second.id, text: 'Gaming' },
        { id: third.id, text: 'Writing' },
      ]
    },
  },
]

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

function renderAt(testCase: Case, state?: unknown): void {
  renderWithProviders(
    <>
      {testCase.screen()}
      <LocationProbe />
    </>,
    state === undefined ? testCase.path : { pathname: testCase.path, state },
  )
}

function cardWith(text: string): HTMLElement {
  const card = screen.getByText(text).closest('li')

  if (!card) {
    throw new Error(`There is no card showing ${text}`)
  }

  return card
}

describe.each(cases)('landing on an entry: $name', (testCase) => {
  it('focuses the card of the entry the request names, and no other', async () => {
    const [, second] = await testCase.seed()

    renderAt(testCase, focusEntryRequest(second?.id ?? -1))
    await screen.findByText(second?.text ?? '')

    await waitFor(() => {
      expect(cardWith(second?.text ?? '')).toHaveFocus()
    })
    for (const other of screen.getAllByRole('listitem')) {
      if (other !== cardWith(second?.text ?? '')) {
        expect(other).not.toHaveFocus()
      }
    }
  })

  it('marks the card it landed on, and takes the mark away when focus moves on', async () => {
    const [first] = await testCase.seed()

    renderAt(testCase, focusEntryRequest(first?.id ?? -1))
    await screen.findByText(first?.text ?? '')

    await waitFor(() => {
      expect(cardWith(first?.text ?? '')).toHaveAttribute('data-landed')
    })

    fireEvent.blur(cardWith(first?.text ?? ''))

    expect(cardWith(first?.text ?? '')).not.toHaveAttribute('data-landed')
  })

  it('focuses nothing when it arrives without a request', async () => {
    const [first] = await testCase.seed()

    renderAt(testCase)
    await screen.findByText(first?.text ?? '')

    expect(document.body).toHaveFocus()
    for (const card of screen.getAllByRole('listitem')) {
      expect(card).not.toHaveAttribute('data-landed')
    }
  })

  it('opens as usual, with no error, when the entry it names does not exist', async () => {
    const [first] = await testCase.seed()

    renderAt(testCase, focusEntryRequest(9999))
    await screen.findByText(first?.text ?? '')

    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(document.body).toHaveFocus()
  })

  it('opens as usual when there is nothing in the list at all', async () => {
    renderAt(testCase, focusEntryRequest(1))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    })
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('clears the request from the history entry, so a reload does not jump again', async () => {
    const [first] = await testCase.seed()

    renderAt(testCase, focusEntryRequest(first?.id ?? -1))
    await screen.findByText(first?.text ?? '')

    await waitFor(() => {
      expect(screen.getByTestId('history-note')).toHaveTextContent('null')
    })
    expect(screen.getByTestId('pathname')).toHaveTextContent(testCase.path)
  })

  it('does not pull focus back to the card later, when an edit form on it is closed', async () => {
    const [first] = await testCase.seed()

    renderAt(testCase, focusEntryRequest(first?.id ?? -1))
    await screen.findByText(first?.text ?? '')
    await waitFor(() => {
      expect(cardWith(first?.text ?? '')).toHaveFocus()
    })

    fireEvent.click(
      within(cardWith(first?.text ?? '')).getByRole('button', { name: testCase.editName }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(
        within(cardWith(first?.text ?? '')).getByRole('button', { name: testCase.editName }),
      ).toHaveFocus()
    })
  })
})
