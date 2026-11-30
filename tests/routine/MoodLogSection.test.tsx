import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'

import MoodLogSection from '@/routine/MoodLogSection'
import { useMoodLog } from '@/routine/useMoodLog'
import { renderWithProviders } from '@tests/helpers/render'

/** The section with the state a routine form gives it, and what the form would read from it. */
function Harness(): ReactElement {
  const log = useMoodLog({ tracker: 'downtime' })

  return (
    <>
      <MoodLogSection log={log} />
      <output aria-label="can save">{String(log.canSave)}</output>
    </>
  )
}

function tick(): void {
  fireEvent.click(screen.getByRole('checkbox', { name: 'Also log how I feel' }))
}

async function choose(label: string): Promise<void> {
  fireEvent.click(await screen.findByRole('checkbox', { name: label }))
}

describe('MoodLogSection: adding', () => {
  it('starts unticked, with nothing else shown and nothing in the way of saving', () => {
    renderWithProviders(<Harness />)

    expect(screen.getByRole('checkbox', { name: 'Also log how I feel' })).not.toBeChecked()
    expect(screen.queryByRole('checkbox', { name: 'Happy' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('can save')).toHaveTextContent('true')
  })

  it('reveals the emotion chips and a slider for each chosen one, with no date or note field', async () => {
    renderWithProviders(<Harness />)

    tick()
    await choose('Happy')

    expect(await screen.findByRole('checkbox', { name: 'Happy' })).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Happy intensity' })).toHaveValue('5')
    expect(screen.queryByLabelText(/date and time/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('offers the whole list of emotions, as the Mood log does', async () => {
    renderWithProviders(<Harness />)

    tick()

    await waitFor(() => {
      expect(screen.getAllByRole('checkbox')).toHaveLength(13)
    })
  })

  it('stops at three emotions, until one is taken back', async () => {
    renderWithProviders(<Harness />)

    tick()
    await choose('Happy')
    await choose('Calm')
    await choose('Tired')

    expect(await screen.findByRole('checkbox', { name: 'Sad' })).toBeDisabled()

    await choose('Tired')

    expect(await screen.findByRole('checkbox', { name: 'Sad' })).toBeEnabled()
  })

  it('says what to do, and cannot be saved, until an emotion is chosen', async () => {
    renderWithProviders(<Harness />)

    tick()

    expect(screen.getByText('Choose how you feel to save your entry.')).toBeInTheDocument()
    expect(screen.getByLabelText('can save')).toHaveTextContent('false')

    await choose('Happy')

    expect(screen.queryByText('Choose how you feel to save your entry.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('can save')).toHaveTextContent('true')
  })

  it('drops the chosen emotions when it is unticked, and starts fresh when ticked again', async () => {
    renderWithProviders(<Harness />)

    tick()
    await choose('Happy')
    tick()

    expect(screen.queryByRole('checkbox', { name: 'Happy' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('can save')).toHaveTextContent('true')

    tick()

    expect(await screen.findByRole('checkbox', { name: 'Happy' })).not.toBeChecked()
  })

  it('has no box to update the time and note when there is no mood yet', () => {
    renderWithProviders(<Harness />)

    tick()

    expect(
      screen.queryByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).not.toBeInTheDocument()
  })
})
