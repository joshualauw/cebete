import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import SleepScreen from '@/screens/SleepScreen'
import { renderWithProviders } from '@tests/helpers/render'

const HOUR = 60 * 60 * 1000

beforeEach(async () => {
  await db.sleepEntries.clear()
})

function openForm(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
}

function setTime(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('SleepScreen', () => {
  it('has the Sleep heading and invites a first entry when there are none', async () => {
    renderWithProviders(<SleepScreen />)

    expect(screen.getByRole('heading', { level: 1, name: 'Sleep' })).toBeInTheDocument()
    expect(await screen.findByText(/no sleep entries yet/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add entry' })).toBeInTheDocument()
  })

  it('lists the stored entries under the heading', async () => {
    const wake = Date.now() - 2 * HOUR

    await db.sleepEntries.add({ bedTime: wake - 8 * HOUR, wakeTime: wake, note: 'deep sleep' })

    renderWithProviders(<SleepScreen />)

    expect(await screen.findByText('deep sleep')).toBeInTheDocument()
    expect(screen.queryByText(/no sleep entries yet/i)).not.toBeInTheDocument()
  })

  it('opens the form, and hides Add entry while it is open', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findByText(/no sleep entries yet/i)

    openForm()

    expect(screen.getByRole('heading', { name: 'New entry' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()
  })

  it('adds a night that then appears in the list, closes the form and returns focus', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findByText(/no sleep entries yet/i)

    openForm()
    setTime('Went to bed', '2026-01-04T22:45')
    setTime('Woke up', '2026-01-05T06:15')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'quiet night' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    const item = await screen.findByRole('listitem')

    expect(item).toHaveTextContent('7 h 30 min')
    expect(item).toHaveTextContent('quiet night')
    expect(screen.queryByRole('heading', { name: 'New entry' })).not.toBeInTheDocument()
    expect(screen.queryByText(/no sleep entries yet/i)).not.toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add entry' })).toHaveFocus()
    })
  })

  it('leaves the list as it was when the form is cancelled, and returns focus', async () => {
    renderWithProviders(<SleepScreen />)
    await screen.findByText(/no sleep entries yet/i)

    openForm()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('heading', { name: 'New entry' })).not.toBeInTheDocument()
    expect(screen.getByText(/no sleep entries yet/i)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add entry' })).toHaveFocus()
    })
  })

  it('still shows a saved entry after the screen is opened again, as after a reload', async () => {
    const first = renderWithProviders(<SleepScreen />)
    await screen.findByText(/no sleep entries yet/i)
    openForm()
    setTime('Went to bed', '2026-01-04T23:00')
    setTime('Woke up', '2026-01-05T07:00')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    first.unmount()

    renderWithProviders(<SleepScreen />)

    expect(await screen.findByRole('listitem')).toHaveTextContent('8 h')
  })
})
