import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { db } from '@/db/db'
import { renderWithProviders } from '@tests/helpers/render'

beforeEach(async () => {
  await db.downtimeEntries.clear()
  await db.moodEntries.clear()
})

describe('logging a mood from the Downtime screen', () => {
  it('shows the mood on the Mood screen with its source, and lets it differ from the entry', async () => {
    renderWithProviders(<App />, '/routine/downtime')
    await screen.findByText(/no downtime entries yet/i)

    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Gaming' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value: '45' } })
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'I beat the boss, so fun' },
    })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Also log how I feel' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Happy' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('listitem')

    const [entry] = await db.downtimeEntries.toArray()
    const [mood] = await db.moodEntries.toArray()

    expect(entry).toBeDefined()
    expect(mood).toMatchObject({
      createdAt: entry?.doneAt,
      note: 'I beat the boss, so fun',
      source: { tracker: 'downtime', id: entry?.id },
    })

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByText('Mood'))

    expect(await screen.findByText('From Downtime · Gaming, 45 min')).toBeInTheDocument()
    expect(screen.getByText('I beat the boss, so fun')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Edit the Happy entry/ }))
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'my own words' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.getByText('my own words')).toBeInTheDocument()
    })
    expect((await db.moodEntries.toArray())[0]?.note).toBe('my own words')
    expect((await db.downtimeEntries.toArray())[0]?.note).toBe('I beat the boss, so fun')
  })
})
