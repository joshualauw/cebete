import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { deleteSleepEntry } from '@/sleep/repository'
import SleepEntryItem from '@/sleep/SleepEntryItem'
import { renderWithProviders } from '@tests/helpers/render'

// Replace the real delete, so the tests can make it fail the way a blocked storage would.
vi.mock('@/sleep/repository', () => ({ deleteSleepEntry: vi.fn() }))

const deleteFn = vi.mocked(deleteSleepEntry)

const entry = {
  id: 3,
  bedTime: new Date(2026, 0, 4, 23, 0).getTime(),
  wakeTime: new Date(2026, 0, 5, 7, 0).getTime(),
}

afterEach(() => {
  vi.restoreAllMocks()
  deleteFn.mockReset()
})

function renderAsking(onDeleted: () => void): void {
  renderWithProviders(
    <SleepEntryItem
      entry={entry}
      onEdit={() => undefined}
      asking
      onAskDelete={() => undefined}
      onKeep={() => undefined}
      onDeleted={onDeleted}
      actionsDisabled={false}
      focusEdit={false}
    />,
  )
}

describe('SleepEntryItem: when deleting fails', () => {
  it('shows a calm message, keeps the question open, and allows a retry', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    deleteFn.mockRejectedValueOnce(new Error('storage unavailable'))
    deleteFn.mockResolvedValueOnce(undefined)
    const onDeleted = vi.fn()
    renderAsking(onDeleted)

    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be deleted/i)
    expect(screen.getByText('Delete this entry? This cannot be undone.')).toBeInTheDocument()
    expect(onDeleted).not.toHaveBeenCalled()
    expect(report).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledOnce()
    })
    expect(deleteFn).toHaveBeenCalledTimes(2)
    expect(deleteFn).toHaveBeenCalledWith(3)
  })
})
