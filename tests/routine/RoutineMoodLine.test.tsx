import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { MoodEntry } from '@/mood/types'
import RoutineMoodLine from '@/routine/RoutineMoodLine'
import { defaultLabelOf } from '@tests/helpers/chips'
import { LocationProbe } from '@tests/helpers/locationProbe'
import { renderWithProviders } from '@tests/helpers/render'

const mood: MoodEntry = {
  id: 7,
  emotions: [
    { emotion: 'happy', intensity: 8 },
    { emotion: 'calm', intensity: 6 },
  ],
  createdAt: 1_000,
  note: 'I beat the boss, so fun',
  source: { tracker: 'downtime', id: 4 },
}

describe('RoutineMoodLine', () => {
  it('shows each emotion with its rating, said in words for a screen reader', () => {
    renderWithProviders(<RoutineMoodLine labelOf={defaultLabelOf} mood={mood} />)

    expect(screen.getByText('Happy', { exact: false })).toHaveTextContent('Happy 8 out of 10')
    expect(screen.getByText('Calm', { exact: false })).toHaveTextContent('Calm 6 out of 10')
  })

  it('shows the emotions in the order they were chosen', () => {
    renderWithProviders(<RoutineMoodLine labelOf={defaultLabelOf} mood={mood} />)

    const text = screen.getByText('Mood').parentElement?.textContent ?? ''

    expect(text.indexOf('Happy')).toBeGreaterThan(-1)
    expect(text.indexOf('Happy')).toBeLessThan(text.indexOf('Calm'))
  })

  it('does not repeat the mood note, since it is the card note', () => {
    renderWithProviders(<RoutineMoodLine labelOf={defaultLabelOf} mood={mood} />)

    expect(screen.queryByText(/beat the boss/i)).not.toBeInTheDocument()
  })

  it('offers a link named after the mood, to the Mood screen', () => {
    renderWithProviders(<RoutineMoodLine labelOf={defaultLabelOf} mood={mood} />)

    const link = screen.getByRole('link', { name: 'See the mood entry: Happy and Calm' })

    expect(link).toHaveAttribute('href', '/mood')
    expect(link).toHaveTextContent('See mood')
  })

  it('sends the request to land on that mood when the link is followed', () => {
    renderWithProviders(
      <>
        <RoutineMoodLine labelOf={defaultLabelOf} mood={mood} />
        <LocationProbe />
      </>,
      '/routine/downtime',
    )

    fireEvent.click(screen.getByRole('link', { name: /^See the mood entry/ }))

    expect(screen.getByTestId('pathname')).toHaveTextContent('/mood')
    expect(screen.getByTestId('history-note')).toHaveTextContent('{"focusEntry":7}')
  })

  it('keeps a single emotion simple', () => {
    renderWithProviders(
      <RoutineMoodLine
        labelOf={defaultLabelOf}
        mood={{ ...mood, emotions: [{ emotion: 'tired', intensity: 3 }] }}
      />,
    )

    const line = screen.getByText('Mood').parentElement

    if (!line) {
      throw new Error('The mood line is missing')
    }

    expect(screen.getByRole('link', { name: 'See the mood entry: Tired' })).toBeInTheDocument()
    expect(within(line).getByText('Tired', { exact: false })).toHaveTextContent('Tired 3 out of 10')
    expect(within(line).queryByText('Happy', { exact: false })).not.toBeInTheDocument()
  })
})

describe('RoutineMoodLine: the emotion names', () => {
  it('shows nothing until the names are known, so an id never flashes before its label', () => {
    const { container } = renderWithProviders(<RoutineMoodLine mood={mood} labelOf={undefined} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the current name of a renamed emotion, in the chips and in the link name', () => {
    renderWithProviders(
      <RoutineMoodLine
        mood={mood}
        labelOf={(id) => (id === mood.emotions[0]?.emotion ? 'Settled' : defaultLabelOf(id))}
      />,
    )

    expect(screen.getByText(/Settled/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Settled/ })).toBeInTheDocument()
  })
})
