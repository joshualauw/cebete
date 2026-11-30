import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import DowntimeList from '@/downtime/DowntimeList'
import { formatEntryTime } from '@/mood/format'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const DONE = new Date(2026, 5, 10, 21, 30).getTime()

beforeEach(async () => {
  await db.downtimeEntries.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DowntimeList', () => {
  it('shows nothing while the first read is under way, so the empty message never flashes', () => {
    renderWithProviders(<DowntimeList />)

    expect(screen.queryByText(/no downtime entries yet/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('invites a first entry when there are none', async () => {
    renderWithProviders(<DowntimeList />)

    expect(await screen.findByText(/no downtime entries yet/i)).toBeInTheDocument()
  })

  it('shows the activity, the minutes, the day and the time of day, and the note', async () => {
    await db.downtimeEntries.add({
      doneAt: DONE,
      activity: 'reading',
      minutes: 90,
      note: 'finished the book',
    })

    renderWithProviders(<DowntimeList />)

    const [item] = await screen.findAllByRole('listitem')

    if (!item) {
      throw new Error('The entry is not listed')
    }

    expect(within(item).getByText('Reading')).toBeInTheDocument()
    expect(within(item).getByText('1 h 30 min')).toBeInTheDocument()
    expect(within(item).getByText(formatEntryTime(DONE))).toBeInTheDocument()
    expect(within(item).getByText('finished the book')).toBeInTheDocument()
  })

  it('shows no note line when there is no note', async () => {
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'gaming', minutes: 45 })

    renderWithProviders(<DowntimeList />)

    const [item] = await screen.findAllByRole('listitem')

    expect(item).toHaveTextContent('Gaming')
    expect(item?.querySelectorAll('p')).toHaveLength(2)
  })

  it('lists the newest entry first', async () => {
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'gaming', minutes: 30 })
    await db.downtimeEntries.add({ doneAt: DONE + 20 * HOUR, activity: 'writing', minutes: 30 })
    await db.downtimeEntries.add({ doneAt: DONE - 20 * HOUR, activity: 'reading', minutes: 30 })

    renderWithProviders(<DowntimeList />)

    const items = await screen.findAllByRole('listitem')

    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Writing'),
      expect.stringContaining('Gaming'),
      expect.stringContaining('Reading'),
    ])
  })

  it('leaves a damaged row out of the list, and the good ones stay', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await db.downtimeEntries.add({ doneAt: DONE, activity: 'gaming', minutes: 30 })
    await db.table('downtimeEntries').add({ doneAt: DONE, activity: 'gaming', minutes: 0 })

    renderWithProviders(<DowntimeList />)

    expect(await screen.findAllByRole('listitem')).toHaveLength(1)
    expect(await db.downtimeEntries.count()).toBe(2)
  })
})

describe('DowntimeList: when the entries cannot be loaded', () => {
  it('shows a calm message and never claims the log is empty', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.downtimeEntries, 'toArray').mockRejectedValue(new Error('storage unavailable'))

    renderWithProviders(
      <>
        <h1>Downtime</h1>
        <DowntimeList />
      </>,
    )

    expect(await screen.findByRole('status')).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('heading', { name: 'Downtime' })).toBeInTheDocument()
    expect(screen.queryByText(/no downtime entries yet/i)).not.toBeInTheDocument()
    expect(report).toHaveBeenCalled()
  })
})
