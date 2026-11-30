import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import EmotionPicker from '@/mood/EmotionPicker'
import type { ChipId } from '@/chips/types'
import { MAX_EMOTIONS } from '@/mood/types'
import { defaultEmotionChips } from '@tests/helpers/chips'
import { renderWithProviders } from '@tests/helpers/render'

const emotions = defaultEmotionChips()

function renderPicker(
  selected: readonly ChipId[] = [],
  onToggle: (emotion: ChipId) => void = () => undefined,
): void {
  renderWithProviders(<EmotionPicker chips={emotions} selected={selected} onToggle={onToggle} />)
}

describe('EmotionPicker', () => {
  it('is a labelled group with one checkbox per emotion', () => {
    renderPicker()

    const group = screen.getByRole('group', { name: 'How are you feeling?' })
    const boxes = screen.getAllByRole('checkbox')

    expect(group).toBeInTheDocument()
    expect(boxes.map((box) => box.getAttribute('value'))).toEqual(emotions.map((chip) => chip.id))
    for (const chip of emotions) {
      expect(screen.getByRole('checkbox', { name: chip.label })).toBeInTheDocument()
    }
  })

  it('says how many can be chosen', () => {
    renderPicker()

    expect(screen.getByText(`Choose up to ${String(MAX_EMOTIONS)}.`)).toBeInTheDocument()
  })

  it('has nothing chosen when nothing is selected', () => {
    renderPicker([])

    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).not.toBeChecked()
    }
  })

  it('shows the selected emotions as chosen, and only those', () => {
    renderPicker(['sad', 'hopeful'])

    expect(screen.getByRole('checkbox', { name: 'Sad' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Hopeful' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Calm' })).not.toBeChecked()
  })

  it('reports each emotion the user taps, whether to choose it or to remove it', () => {
    const onToggle = vi.fn()
    renderPicker(['calm'], onToggle)

    fireEvent.click(screen.getByRole('checkbox', { name: 'Anxious' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calm' }))

    expect(onToggle).toHaveBeenNthCalledWith(1, 'anxious')
    expect(onToggle).toHaveBeenNthCalledWith(2, 'calm')
  })
})

describe('EmotionPicker: the limit', () => {
  const full: readonly ChipId[] = ['calm', 'happy', 'sad']

  it('keeps every emotion available below the limit, with no message', () => {
    renderPicker(['calm', 'happy'])

    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).toBeEnabled()
    }
    expect(screen.queryByText(/most you can choose/i)).not.toBeInTheDocument()
  })

  it('switches off the emotions not chosen once the limit is reached', () => {
    renderPicker(full)

    expect(full).toHaveLength(MAX_EMOTIONS)
    expect(screen.getByRole('checkbox', { name: 'Tired' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Angry' })).toBeDisabled()
  })

  it('keeps the chosen emotions available, so any of them can be removed', () => {
    renderPicker(full)

    for (const label of ['Calm', 'Happy', 'Sad']) {
      expect(screen.getByRole('checkbox', { name: label })).toBeEnabled()
    }
  })

  it('explains the limit in a calm message that is announced politely', () => {
    renderPicker(full)

    const message = screen.getByText(/most you can choose/i)

    expect(message).toHaveTextContent(/remove one/i)
    expect(message).toHaveAttribute('aria-live', 'polite')
  })

  it('keeps the message on the page even when empty, so it is announced when it appears', () => {
    const { container } = renderWithProviders(
      <EmotionPicker chips={emotions} selected={[]} onToggle={() => undefined} />,
    )

    expect(container.querySelector('[aria-live="polite"]')).toBeEmptyDOMElement()
  })
})

describe('EmotionPicker: the chips it is given', () => {
  it('offers exactly the chips it is given, in the order given, under their labels', () => {
    renderWithProviders(
      <EmotionPicker
        chips={[
          { id: 'b', list: 'emotion', label: 'Brave', position: 0, hidden: false },
          { id: 'a', list: 'emotion', label: 'Amused', position: 1, hidden: false },
        ]}
        selected={[]}
        onToggle={() => undefined}
      />,
    )

    expect(screen.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)).toEqual(
      ['Brave', 'Amused'],
    )
  })

  it('offers nothing at all while it has no chips yet', () => {
    renderWithProviders(<EmotionPicker chips={[]} selected={[]} onToggle={() => undefined} />)

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  })

  it('reports the id of a chip the user added, not its label', () => {
    const onToggle = vi.fn()
    renderWithProviders(
      <EmotionPicker
        chips={[{ id: 'c1b2', list: 'emotion', label: 'Wistful', position: 0, hidden: false }]}
        selected={[]}
        onToggle={onToggle}
      />,
    )

    fireEvent.click(screen.getByRole('checkbox', { name: 'Wistful' }))

    expect(onToggle).toHaveBeenCalledWith('c1b2')
  })
})
