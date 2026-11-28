import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import { formatEntryDate } from '@/mood/format'
import { formatClockTime } from '@/sleep/format'
import SleepList from '@/sleep/SleepList'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 7, 30).getTime()

beforeEach(async () => {
  await db.sleepEntries.clear()
})

describe('SleepList', () => {
  it('shows nothing while the first read is under way, so the empty message never flashes', () => {
    renderWithProviders(<SleepList />)

    expect(screen.queryByText(/no sleep entries yet/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('invites a first entry when there are none', async () => {
    renderWithProviders(<SleepList />)

    expect(await screen.findByText(/no sleep entries yet/i)).toBeInTheDocument()
  })

  it('shows the date, the bed and wake-up times, the time asleep and the note', async () => {
    await db.sleepEntries.add({
      bedTime: WOKE - 7.5 * HOUR,
      wakeTime: WOKE,
      note: 'woke twice',
    })

    renderWithProviders(<SleepList />)

    const [item] = await screen.findAllByRole('listitem')

    if (!item) {
      throw new Error('The entry is not listed')
    }

    expect(within(item).getByText(/7 h 30 min/)).toBeInTheDocument()
    expect(within(item).getByText(formatEntryDate(WOKE))).toBeInTheDocument()
    const text = item.textContent
    const bed = text.indexOf(formatClockTime(WOKE - 7.5 * HOUR))
    const arrow = text.indexOf('→')
    const wake = text.indexOf(formatClockTime(WOKE), arrow)

    expect(bed).toBeGreaterThanOrEqual(0)
    expect(arrow).toBeGreaterThan(bed)
    expect(wake).toBeGreaterThan(arrow)
    expect(within(item).getByText('woke twice')).toBeInTheDocument()
  })

  it('shows no note when there is none', async () => {
    await db.sleepEntries.add({ bedTime: WOKE - 8 * HOUR, wakeTime: WOKE })

    renderWithProviders(<SleepList />)

    const [item] = await screen.findAllByRole('listitem')

    expect(item).toHaveTextContent('8 h')
    expect(item?.querySelectorAll('p')).toHaveLength(2)
  })

  it('lists the newest wake-up first', async () => {
    await db.sleepEntries.add({ bedTime: WOKE - 7 * HOUR, wakeTime: WOKE })
    await db.sleepEntries.add({ bedTime: WOKE + 17 * HOUR, wakeTime: WOKE + 23 * HOUR })
    await db.sleepEntries.add({ bedTime: WOKE - 31 * HOUR, wakeTime: WOKE - 24 * HOUR - HOUR / 2 })

    renderWithProviders(<SleepList />)

    const items = await screen.findAllByRole('listitem')

    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('6 h'),
      expect.stringContaining('7 h'),
      expect.stringContaining('6 h 30 min'),
    ])
  })

  it('updates by itself when an entry is added', async () => {
    renderWithProviders(<SleepList />)
    await screen.findByText(/no sleep entries yet/i)

    await db.sleepEntries.add({ bedTime: WOKE - 8 * HOUR, wakeTime: WOKE })

    expect(await screen.findByRole('listitem')).toHaveTextContent('8 h')
  })

  it('is a labelled section for assistive technology', async () => {
    renderWithProviders(<SleepList />)

    expect(await screen.findByRole('region', { name: 'Sleep entries' })).toBeInTheDocument()
  })
})
