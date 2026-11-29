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

describe('the Routine switcher: as tabs', () => {
  it('shows each tab as a link with its own label and address', () => {
    renderWithProviders(<App />, '/routine/sleep')

    const links = within(switcher()).getAllByRole('link')

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/routine/sleep',
      '/routine/movement',
      '/routine/downtime',
    ])
    for (const link of links) {
      expect(link).toHaveAccessibleName(link.textContent)
      expect(link.textContent).not.toBe('')
    }
  })

  it('gives each tab one icon, hidden from assistive technology', () => {
    renderWithProviders(<App />, '/routine/sleep')

    for (const link of within(switcher()).getAllByRole('link')) {
      const icons = link.querySelectorAll('svg')

      expect(icons).toHaveLength(1)
      expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it.each([
    ['/routine/sleep', 'Sleep'],
    ['/routine/movement', 'Movement'],
    ['/routine/downtime', 'Downtime'],
  ])('marks only the tab of the current screen at %s', (route, tab) => {
    renderWithProviders(<App />, route)

    expect(currentIn(switcher())).toEqual([tab])
  })
})

describe('the Routine switcher', () => {
  it('offers Sleep, Movement and Downtime on the sleep screen, with Sleep marked as current', () => {
    renderWithProviders(<App />, '/routine/sleep')

    expect(
      within(switcher())
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Sleep', 'Movement', 'Downtime'])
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

  it('opens Downtime from Sleep and from Movement, and back, keeping Routine current in the bottom bar', async () => {
    renderWithProviders(<App />, '/routine/sleep')

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Downtime' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Downtime' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Downtime'])
    expect(currentIn(mainBar())).toEqual(['Routine'])

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Movement' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Movement' })).toBeInTheDocument()

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Downtime' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Downtime' })).toBeInTheDocument()

    fireEvent.click(within(switcher()).getByRole('link', { name: 'Sleep' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Sleep' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Sleep'])
    expect(currentIn(mainBar())).toEqual(['Routine'])
  })

  it('opens straight on Downtime at its own address, as after a reload', () => {
    renderWithProviders(<App />, '/routine/downtime')

    expect(screen.getByRole('heading', { level: 1, name: 'Downtime' })).toBeInTheDocument()
    expect(currentIn(switcher())).toEqual(['Downtime'])
    expect(currentIn(mainBar())).toEqual(['Routine'])
  })
})
