import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import MoodScreen from '@/screens/MoodScreen'
import { renderWithProviders } from '@tests/helpers/render'

const DONE = new Date(2026, 5, 10, 20, 0).getTime()
const FELT = new Date(2026, 5, 10, 21, 0).getTime()

let downtimeId: number
let moodId: number

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.downtimeEntries.clear()
  downtimeId = await db.downtimeEntries.add({ doneAt: DONE, activity: 'gaming', minutes: 45 })
  moodId = await db.moodEntries.add({
    emotions: [{ emotion: 'happy', intensity: 8 }],
    createdAt: FELT,
    note: 'I beat the boss',
    source: { tracker: 'downtime', id: downtimeId },
  })
})

describe('MoodScreen: editing a mood that has a source', () => {
  it('keeps the source line after saving, and leaves the time and note free to change', async () => {
    renderWithProviders(<MoodScreen />)
    await screen.findByText('From Downtime · Gaming, 45 min')

    fireEvent.click(screen.getByRole('button', { name: /^Edit the Happy entry/ }))

    expect(screen.getByRole('heading', { name: 'Edit entry' })).toBeInTheDocument()
    expect(screen.getByLabelText('Date and time')).toBeEnabled()
    expect(screen.getByRole('textbox', { name: /note/i })).toBeEnabled()

    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'my own words' },
    })
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-10T22:15' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Edit entry' })).not.toBeInTheDocument()
    })
    expect(await screen.findByText('From Downtime · Gaming, 45 min')).toBeInTheDocument()
    expect(screen.getByText('my own words')).toBeInTheDocument()
    expect(await db.moodEntries.get(moodId)).toMatchObject({
      note: 'my own words',
      createdAt: new Date(2026, 5, 10, 22, 15).getTime(),
      source: { tracker: 'downtime', id: downtimeId },
    })
  })

  it('does not change the routine entry when the mood is edited', async () => {
    renderWithProviders(<MoodScreen />)
    await screen.findByText('From Downtime · Gaming, 45 min')

    fireEvent.click(screen.getByRole('button', { name: /^Edit the Happy entry/ }))
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'changed' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('changed')

    expect(await db.downtimeEntries.get(downtimeId)).toEqual({
      id: downtimeId,
      doneAt: DONE,
      activity: 'gaming',
      minutes: 45,
    })
  })

  it('keeps the mood when the routine entry is deleted, and drops only the line', async () => {
    renderWithProviders(<MoodScreen />)
    await screen.findByText('From Downtime · Gaming, 45 min')

    await db.downtimeEntries.delete(downtimeId)

    await waitFor(() => {
      expect(screen.queryByText(/^From /)).not.toBeInTheDocument()
    })
    expect(screen.getByText('I beat the boss')).toBeInTheDocument()
    expect(await db.moodEntries.count()).toBe(1)
  })
})
