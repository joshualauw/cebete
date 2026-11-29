import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from '@/App'
import { renderWithProviders } from '@tests/helpers/render'

function switcher(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Routine' })
}

function mainBar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Main' })
}

function currentIn(region: HTMLElement): string[] {
  return within(region)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
}

describe('the Routine switcher', () => {
  it('offers Sleep and Movement on the sleep screen, with Sleep marked as current', () => {
    renderWithProviders(<App />, '/routine/sleep')

    expect(
      within(switcher())
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Sleep', 'Movement'])
    expect(currentIn(switcher())).toEqual(['Sleep'])
    expect(screen.getByRole('heading', { level: 1, name: 'Sleep' })).toBeInTheDocument()
  })

  it('shows Sleep when Routine is opened by its plain address', () => {
    renderWithProviders(<App />, '/routine')

    expect(screen.getByRole('heading', { level: 1, name: 'Sleep' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Sleep'])
  })

  it('opens Movement from Sleep, and back, keeping Routine current in the bottom bar', async () => {
    renderWithProviders(<App />, '/routine/sleep')

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Movement' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Movement' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Movement'])
    expect(currentIn(mainBar())).toEqual(['Routine'])

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Sleep' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Sleep' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Sleep'])
    expect(currentIn(mainBar())).toEqual(['Routine'])
  })

  it('opens straight on Movement at its own address, as after a reload', () => {
    renderWithProviders(<App />, '/routine/movement')

    expect(screen.getByRole('heading', { level: 1, name: 'Movement' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Movement'])
    expect(currentIn(mainBar())).toEqual(['Routine'])
  })
})
