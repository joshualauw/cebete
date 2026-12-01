import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import MoodScreen from '@/screens/MoodScreen'
import { renderWithProviders } from '@tests/helpers/render'

beforeEach(async () => {
  await db.moodEntries.clear()
})

describe('MoodScreen: with no Routine feature', () => {
  it('shows an entry that still holds an old link to a routine entry as an ordinary one', async () => {
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 6 }],
      note: 'after a run',
      createdAt: new Date(2026, 5, 10, 18, 30).getTime(),
      source: { tracker: 'movement', id: 1 },
    })

    renderWithProviders(<MoodScreen />)

    expect(await screen.findByText('after a run')).toBeVisible()
    expect(screen.queryByText(/^From /)).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('offers no choice about a routine entry in the form', async () => {
    renderWithProviders(<MoodScreen />)

    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))

    expect(await screen.findByRole('checkbox', { name: 'Calm' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /also log how i feel/i })).not.toBeInTheDocument()
  })

  it('offers no choice about a routine entry when deleting an entry', async () => {
    await db.moodEntries.add({
      emotions: [{ emotion: 'calm', intensity: 6 }],
      createdAt: new Date(2026, 5, 10, 18, 30).getTime(),
    })

    renderWithProviders(<MoodScreen />)
    fireEvent.click(await screen.findByRole('button', { name: /^Delete/ }))

    expect(await screen.findByRole('button', { name: 'Yes, delete' })).toBeVisible()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
