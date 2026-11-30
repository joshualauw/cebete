import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { updateMoodEntry } from '@/mood/repository'
import { saveWithMood } from '@/routine/moodLink'
import SleepForm from '@/sleep/SleepForm'
import { addSleepEntry } from '@/sleep/repository'
import type { SleepEntry } from '@/sleep/types'
import { renderWithProviders } from '@tests/helpers/render'

const NOW = new Date(2026, 5, 10, 7, 15, 30, 250).getTime()
const BED = new Date(2026, 0, 3, 23, 0, 0, 111).getTime()
const WOKE = new Date(2026, 0, 4, 6, 30, 0, 222).getTime()

beforeEach(async () => {
  await db.sleepEntries.clear()
  await db.moodEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function check(label: string): Promise<void> {
  fireEvent.click(await screen.findByRole('checkbox', { name: label }))
}

function typeNote(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value } })
}

function setTime(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

async function ready(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
}

describe('SleepForm: logging a mood while adding', () => {
  it('gives the mood the wake-up time and the note, not the bed time', async () => {
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    typeNote('presentation today, hope it goes well')
    await check('Also log how I feel')
    await check('Anxious')
    await check('Hopeful')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    const [entry] = await db.sleepEntries.toArray()

    expect(entry).toBeDefined()
    expect(entry?.wakeTime).toBe(NOW)
    expect(entry?.bedTime).toBeLessThan(NOW)
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: [
          { emotion: 'anxious', intensity: 5 },
          { emotion: 'hopeful', intensity: 5 },
        ],
        createdAt: NOW,
        note: 'presentation today, hope it goes well',
        source: { tracker: 'sleep', id: entry?.id },
      },
    ])
  })

  it('uses a wake-up time the user chose', async () => {
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    setTime('Went to bed', '2026-06-09T23:00')
    setTime('Woke up', '2026-06-10T06:45')
    await check('Also log how I feel')
    await check('Tired')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.moodEntries.toArray())[0]?.createdAt).toBe(
      new Date(2026, 5, 10, 6, 45).getTime(),
    )
  })

  it('saves no mood when the box stays unticked', async () => {
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.sleepEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('cannot be saved with the box ticked and no emotion chosen', async () => {
    renderWithProviders(<SleepForm onDone={() => undefined} />)

    await check('Also log how I feel')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    await check('Calm')

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('saves neither when the night overlaps another, explains it, and keeps what was chosen', async () => {
    await addSleepEntry({ bedTime: NOW - 9 * 60 * 60 * 1000, wakeTime: NOW - 60 * 60 * 1000 })
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    setTime('Went to bed', '2026-06-09T23:00')
    setTime('Woke up', '2026-06-10T07:00')
    await check('Also log how I feel')
    await check('Calm')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/overlaps another sleep entry/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.sleepEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
    expect(await screen.findByRole('checkbox', { name: 'Calm' })).toBeChecked()
  })
})

describe('SleepForm: editing an entry that has a mood', () => {
  let saved: SleepEntry

  beforeEach(async () => {
    saved = await saveWithMood({
      tracker: 'sleep',
      save: () => addSleepEntry({ bedTime: BED, wakeTime: WOKE, note: 'slept badly' }),
      momentOf: (entry) => entry.wakeTime,
      mood: { kind: 'create', emotions: [{ emotion: 'tired', intensity: 8 }] },
    })
  })

  it('shows the mood emotions and the update box ticked, since the mood has the wake-up time', async () => {
    renderWithProviders(<SleepForm entry={saved} onDone={() => undefined} />)

    expect(await screen.findByRole('checkbox', { name: 'Tired' })).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).toBeChecked()
  })

  it('moves the mood to the new wake-up time and note when the update box is ticked', async () => {
    const onDone = vi.fn()
    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    await screen.findByRole('checkbox', { name: 'Tired' })
    await ready()

    setTime('Woke up', '2026-01-04T07:15')
    typeNote('slept better than I thought')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      createdAt: new Date(2026, 0, 4, 7, 15).getTime(),
      note: 'slept better than I thought',
      source: { tracker: 'sleep', id: saved.id },
    })
  })

  it('leaves the mood alone when the update box is unticked', async () => {
    const onDone = vi.fn()
    renderWithProviders(<SleepForm entry={saved} onDone={onDone} />)
    await screen.findByRole('checkbox', { name: 'Tired' })
    await ready()

    await check("Also update the mood's time and note")
    setTime('Woke up', '2026-01-04T07:15')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      createdAt: WOKE,
      note: 'slept badly',
    })
  })

  it('starts the update box unticked when the mood no longer matches the wake-up time', async () => {
    const [mood] = await db.moodEntries.toArray()

    if (!mood) {
      throw new Error('The mood is missing')
    }
    await updateMoodEntry(mood.id, {
      emotions: mood.emotions,
      note: 'slept badly',
      createdAt: WOKE + 60_000,
    })

    renderWithProviders(<SleepForm entry={saved} onDone={() => undefined} />)
    await screen.findByRole('checkbox', { name: 'Tired' })

    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).not.toBeChecked()
  })

  it('changes nothing when the edit overlaps another night', async () => {
    await addSleepEntry({
      bedTime: new Date(2026, 0, 4, 7, 0).getTime(),
      wakeTime: new Date(2026, 0, 4, 9, 0).getTime(),
    })
    const moodBefore = await db.moodEntries.toArray()
    renderWithProviders(<SleepForm entry={saved} onDone={() => undefined} />)
    await screen.findByRole('checkbox', { name: 'Tired' })
    await ready()

    setTime('Woke up', '2026-01-04T08:00')
    await check('Tired')
    await check('Calm')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/overlaps another sleep entry/i)
    expect(await db.moodEntries.toArray()).toEqual(moodBefore)
  })
})
