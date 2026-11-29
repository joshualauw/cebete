import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SleepList from '@/sleep/SleepList'
import { renderWithProviders } from '@tests/helpers/render'

// Make reading the entries fail, as it would if the browser blocked its storage.
vi.mock('@/sleep/repository', () => ({
  listSleepEntries: vi.fn().mockRejectedValue(new Error('storage unavailable')),
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SleepList: when the entries cannot be loaded', () => {
  it('shows a calm message, never claims the log is empty, and the rest of the screen works', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    renderWithProviders(
      <>
        <h1>Sleep</h1>
        <SleepList />
      </>,
    )

    const message = await screen.findByRole('status')

    expect(message).toHaveTextContent(/could not be loaded/i)
    expect(screen.getByRole('heading', { name: 'Sleep' })).toBeInTheDocument()
    expect(screen.queryByText(/no sleep entries yet/i)).not.toBeInTheDocument()
    expect(report).toHaveBeenCalled()
  })
})
