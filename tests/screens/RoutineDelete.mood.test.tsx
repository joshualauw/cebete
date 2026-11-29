import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import { addDowntimeEntry } from '@/downtime/repository'
import { addMovementEntry } from '@/movement/repository'
import { saveWithMood } from '@/routine/moodLink'
import DowntimeScreen from '@/screens/DowntimeScreen'
import MovementScreen from '@/screens/MovementScreen'
import SleepScreen from '@/screens/SleepScreen'
import { addSleepEntry } from '@/sleep/repository'
import { renderWithProviders } from '@tests/helpers/render'
import type { EmotionRating } from '@/mood/types'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 6, 30).getTime()
const happy: readonly EmotionRating[] = [{ emotion: 'happy', intensity: 8 }]

type Case = {
  readonly tracker: 'sleep' | 'movement' | 'downtime'
  readonly screen: () => ReactElement
  /** Adds one entry, with a mood or without. */
  readonly add: (withMood: boolean) => Promise<void>
  readonly table: 'sleepEntries' | 'movementEntries' | 'downtimeEntries'
}

const cases: readonly Case[] = [
  {
    tracker: 'sleep',
    screen: () => <SleepScreen />,
    table: 'sleepEntries',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'sleep',
        save: () => addSleepEntry({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE, note: 'a note' }),
        momentOf: (entry) => entry.wakeTime,
        mood: withMood ? { kind: 'create', emotions: happy } : { kind: 'none' },
      })
    },
  },
  {
    tracker: 'movement',
    screen: () => <MovementScreen />,
    table: 'movementEntries',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'movement',
        save: () => addMovementEntry({ movedAt: WOKE, exercises: ['sport'], note: 'a note' }),
        momentOf: (entry) => entry.movedAt,
        mood: withMood ? { kind: 'create', emotions: happy } : { kind: 'none' },
      })
    },
  },
  {
    tracker: 'downtime',
    screen: () => <DowntimeScreen />,
    table: 'downtimeEntries',
    add: async (withMood) => {
      await saveWithMood({
        tracker: 'downtime',
        save: () =>
          addDowntimeEntry({ doneAt: WOKE, activity: 'gaming', minutes: 45, note: 'a note' }),
        momentOf: (entry) => entry.doneAt,
        mood: withMood ? { kind: 'create', emotions: happy } : { kind: 'none' },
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

async function askToDelete(): Promise<void> {
  fireEvent.click(
    await screen.findByRole('button', { name: /^Delete the (sleep|movement|downtime) entry/ }),
  )
}

describe.each(cases)('deleting a $tracker entry that has a mood', (testCase) => {
  it('offers to delete the mood too, off by default', async () => {
    await testCase.add(true)
    renderWithProviders(testCase.screen())

    await askToDelete()

    expect(
      await screen.findByRole('checkbox', { name: 'Also delete the mood entry' }),
    ).not.toBeChecked()
  })

  it('leaves the mood as an ordinary entry, without its source line, when it is not ticked', async () => {
    await testCase.add(true)
    renderWithProviders(testCase.screen())

    await askToDelete()
    await screen.findByRole('checkbox', { name: 'Also delete the mood entry' })
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(async () => {
      expect(await db.table(testCase.table).count()).toBe(0)
    })

    const moods = await db.moodEntries.toArray()

    expect(moods).toHaveLength(1)
    expect(moods[0]).toMatchObject({ emotions: happy })
    expect(moods[0]).not.toHaveProperty('source')
  })

  it('deletes the mood as well when the choice is ticked', async () => {
    await testCase.add(true)
    renderWithProviders(testCase.screen())

    await askToDelete()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Also delete the mood entry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(async () => {
      expect(await db.table(testCase.table).count()).toBe(0)
    })
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('asks again with the choice off after Keep', async () => {
    await testCase.add(true)
    renderWithProviders(testCase.screen())

    await askToDelete()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Also delete the mood entry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    await askToDelete()

    expect(
      await screen.findByRole('checkbox', { name: 'Also delete the mood entry' }),
    ).not.toBeChecked()
    expect(await db.table(testCase.table).count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(1)
  })
})

describe.each(cases)('deleting a $tracker entry that has no mood', (testCase) => {
  it('shows no choice about a mood, and deletes the entry', async () => {
    await testCase.add(false)
    await db.moodEntries.add({ emotions: happy, createdAt: WOKE })
    renderWithProviders(testCase.screen())

    await askToDelete()
    // Waiting here lets the lookup for a mood finish, so its absence means something.
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(
      screen.queryByRole('checkbox', { name: 'Also delete the mood entry' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(async () => {
      expect(await db.table(testCase.table).count()).toBe(0)
    })
    expect(await db.moodEntries.count()).toBe(1)
  })
})
