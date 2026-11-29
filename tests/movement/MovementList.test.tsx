import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { formatEntryTime } from '@/mood/format'
import MovementList from '@/movement/MovementList'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000
const MOVED = new Date(2026, 5, 10, 18, 30).getTime()

beforeEach(async () => {
  await db.movementEntries.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MovementList', () => {
  it('shows nothing while the first read is under way, so the empty message never flashes', () => {
    renderWithProviders(<MovementList />)

    expect(screen.queryByText(/no movement entries yet/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('invites a first entry when there are none', async () => {
    renderWithProviders(<MovementList />)

    expect(await screen.findByText(/no movement entries yet/i)).toBeInTheDocument()
  })

  it('shows the exercises, the day and the time of day, and the note', async () => {
    await db.movementEntries.add({
      movedAt: MOVED,
      exercises: ['legDay', 'coreDay'],
      note: 'felt strong',
    })

    renderWithProviders(<MovementList />)

    const [item] = await screen.findAllByRole('listitem')

    if (!item) {
      throw new Error('The entry is not listed')
    }

    expect(within(item).getByText('Leg day and Core day')).toBeInTheDocument()
    expect(within(item).getByText(formatEntryTime(MOVED))).toBeInTheDocument()
    expect(within(item).getByText('felt strong')).toBeInTheDocument()
  })

  it('shows a single exercise as it is, and no note when there is none', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['jogging'] })

    renderWithProviders(<MovementList />)

    const [item] = await screen.findAllByRole('listitem')

    expect(item).toHaveTextContent('Jogging')
    expect(item?.querySelectorAll('p')).toHaveLength(1)
  })

  it('lists the newest workout first', async () => {
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })
    await db.movementEntries.add({ movedAt: MOVED + 20 * HOUR, exercises: ['fullBody'] })
    await db.movementEntries.add({ movedAt: MOVED - 20 * HOUR, exercises: ['jogging'] })

    renderWithProviders(<MovementList />)

    const items = await screen.findAllByRole('listitem')

    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Full body'),
      expect.stringContaining('Sport'),
      expect.stringContaining('Jogging'),
    ])
  })

  it('leaves a damaged row out of the list, and the good ones stay', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await db.movementEntries.add({ movedAt: MOVED, exercises: ['sport'] })
    await db.table('movementEntries').add({ movedAt: MOVED, exercises: ['yoga'] })

    renderWithProviders(<MovementList />)

    expect(await screen.findAllByRole('listitem')).toHaveLength(1)
    expect(await db.movementEntries.count()).toBe(2)
  })
})

describe('MovementList: when the entries cannot be loaded', () => {
  it('shows a calm message and never claims the log is empty', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.movementEntries, 'toArray').mockRejectedValue(new Error('storage unavailable'))

    renderWithProviders(
      <>
        <h1>Movement</h1>
        <MovementList />
      </>,
    )

    expect(await screen.findByRole('status')).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('heading', { name: 'Movement' })).toBeInTheDocument()
    expect(screen.queryByText(/no movement entries yet/i)).not.toBeInTheDocument()
    expect(report).toHaveBeenCalled()
  })
})
