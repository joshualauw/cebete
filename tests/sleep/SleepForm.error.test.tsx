import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { addSleepEntry } from '@/sleep/repository'
import SleepForm from '@/sleep/SleepForm'
import { renderWithProviders } from '@tests/helpers/render'

// Replace the real save, so the tests can make it fail the way a blocked storage would.
vi.mock('@/sleep/repository', () => ({ addSleepEntry: vi.fn() }))

const saveFn = vi.mocked(addSleepEntry)

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

afterEach(() => {
  vi.restoreAllMocks()
  saveFn.mockReset()
})

describe('SleepForm: when saving fails', () => {
  it('shows a calm message, stays open, and keeps what the user typed', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    saveFn.mockRejectedValueOnce(new Error('storage unavailable'))
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'woke twice' },
    })
    fireEvent.change(screen.getByLabelText('Went to bed'), {
      target: { value: '2026-06-01T22:15' },
    })
    save()

    const message = await screen.findByRole('alert')

    expect(message).toHaveTextContent(/could not be saved/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('woke twice')
    expect(screen.getByLabelText('Went to bed')).toHaveValue('2026-06-01T22:15')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    expect(report).toHaveBeenCalled()
  })

  it('lets the user try again, and closes once the retry works', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    saveFn.mockRejectedValueOnce(new Error('storage unavailable'))
    saveFn.mockResolvedValueOnce({ id: 1, bedTime: 1, wakeTime: 2 })
    const onDone = vi.fn()
    renderWithProviders(<SleepForm onDone={onDone} />)

    save()
    await screen.findByRole('alert')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(saveFn).toHaveBeenCalledTimes(2)
  })
})
