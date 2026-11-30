import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import App from '@/App'
import { resetChips } from '@tests/helpers/chips'
import { LocationProbe } from '@tests/helpers/locationProbe'
import { renderWithProviders } from '@tests/helpers/render'

beforeEach(async () => {
  await resetChips()
})

afterEach(async () => {
  await resetChips()
})

function BackButton(): ReactElement {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() => {
        void navigate(-1)
      }}
    >
      Go back
    </button>
  )
}

function renderApp(route: string): void {
  renderWithProviders(
    <>
      <App />
      <LocationProbe />
      <BackButton />
    </>,
    route,
  )
}

function tabs(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Chip lists' })
}

function pathname(): string {
  return screen.getByTestId('pathname').textContent
}

function currentTabs(): string[] {
  return within(tabs())
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
}

function openTab(name: string): void {
  fireEvent.click(within(tabs()).getByRole('link', { name }))
}

describe('the chip list tabs', () => {
  it('shows Exercises, Activities and Emotions as links, each with one hidden icon', async () => {
    renderApp('/settings/chips/exercises')
    await screen.findByRole('region', { name: 'Exercises' })

    const links = within(tabs()).getAllByRole('link')

    expect(links.map((link) => link.textContent)).toEqual(['Exercises', 'Activities', 'Emotions'])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/settings/chips/exercises',
      '/settings/chips/activities',
      '/settings/chips/emotions',
    ])
    for (const link of links) {
      const icons = link.querySelectorAll('svg')

      expect(icons).toHaveLength(1)
      expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it.each([
    ['/settings/chips/exercises', 'Exercises'],
    ['/settings/chips/activities', 'Activities'],
    ['/settings/chips/emotions', 'Emotions'],
  ])('opens straight on %s, with only that list shown and its tab marked', async (route, name) => {
    renderApp(route)

    expect(await screen.findByRole('region', { name })).toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(1)
    expect(currentTabs()).toEqual([name])
  })

  it('switches the list when a tab is chosen, keeping Settings current in the bottom bar', async () => {
    renderApp('/settings/chips/exercises')
    await screen.findByRole('region', { name: 'Exercises' })

    openTab('Emotions')

    expect(await screen.findByRole('region', { name: 'Emotions' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Exercises' })).not.toBeInTheDocument()
    expect(currentTabs()).toEqual(['Emotions'])
    expect(pathname()).toBe('/settings/chips/emotions')

    const bar = screen.getByRole('navigation', { name: 'Main' })
    const current = within(bar)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')

    expect(current.map((link) => link.textContent)).toEqual(['Settings'])
  })

  it('keeps the heading and the link back to Settings on every tab', async () => {
    renderApp('/settings/chips/activities')
    await screen.findByRole('region', { name: 'Activities' })

    expect(screen.getByRole('heading', { level: 1, name: 'Manage chips' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Settings' })[0]).toHaveAttribute(
      'href',
      '/settings',
    )
  })

  it('leads the plain address to Exercises, and Back returns to where the user came from', async () => {
    renderApp('/settings')

    fireEvent.click(await screen.findByRole('link', { name: 'Manage chips' }))

    expect(await screen.findByRole('region', { name: 'Exercises' })).toBeInTheDocument()
    expect(pathname()).toBe('/settings/chips/exercises')

    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))

    await waitFor(() => {
      expect(pathname()).toBe('/settings')
    })
  })

  it('leads the plain address, opened directly, to Exercises', async () => {
    renderApp('/settings/chips')

    expect(await screen.findByRole('region', { name: 'Exercises' })).toBeInTheDocument()
    expect(pathname()).toBe('/settings/chips/exercises')
  })

  it.each(['/settings/chips/unknown', '/settings/chips/exercises/extra', '/settings/chips/'])(
    'leads the unknown address %s to Exercises',
    async (route) => {
      renderApp(route)

      expect(await screen.findByRole('region', { name: 'Exercises' })).toBeInTheDocument()
      expect(pathname()).toBe('/settings/chips/exercises')
    },
  )

  it('shows the archived list of a tab folded each time the tab is shown', async () => {
    renderApp('/settings/chips/exercises')
    const section = await screen.findByRole('region', { name: 'Exercises' })

    fireEvent.click(within(section).getByRole('button', { name: 'Archive Sport' }))
    fireEvent.click(await within(section).findByRole('button', { name: /^Archived/ }))
    expect(within(section).getByRole('button', { name: 'Archived' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )

    openTab('Activities')
    await screen.findByRole('region', { name: 'Activities' })
    openTab('Exercises')

    const again = await screen.findByRole('region', { name: 'Exercises' })

    expect(await within(again).findByRole('button', { name: 'Archived (1)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('clears the announcement when the tab changes', async () => {
    renderApp('/settings/chips/exercises')
    const section = await screen.findByRole('region', { name: 'Exercises' })

    fireEvent.click(within(section).getByRole('button', { name: 'Archive Sport' }))
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Archived Sport.')
    })

    openTab('Activities')
    await screen.findByRole('region', { name: 'Activities' })

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('drops an open delete question when the tab changes', async () => {
    renderApp('/settings/chips/exercises')
    const section = await screen.findByRole('region', { name: 'Exercises' })

    fireEvent.click(within(section).getByRole('button', { name: 'Archive Sport' }))
    fireEvent.click(await within(section).findByRole('button', { name: /^Archived/ }))
    fireEvent.click(await within(section).findByRole('button', { name: 'Delete Sport' }))
    expect(await within(section).findByText(/delete this chip/i)).toBeVisible()

    openTab('Activities')
    await screen.findByRole('region', { name: 'Activities' })
    openTab('Exercises')

    const again = await screen.findByRole('region', { name: 'Exercises' })

    expect(await within(again).findByRole('button', { name: 'Archived (1)' })).toBeVisible()
    expect(within(again).queryByText(/delete this chip/i)).toBeNull()
  })

  it('drops an open rename field when the tab changes', async () => {
    renderApp('/settings/chips/exercises')
    const section = await screen.findByRole('region', { name: 'Exercises' })

    fireEvent.click(within(section).getByRole('button', { name: 'Rename Sport' }))
    expect(within(section).getByRole('textbox', { name: 'Name of the exercise' })).toBeVisible()

    openTab('Activities')
    await screen.findByRole('region', { name: 'Activities' })
    openTab('Exercises')

    const again = await screen.findByRole('region', { name: 'Exercises' })

    expect(within(again).queryByRole('textbox', { name: 'Name of the exercise' })).toBeNull()
    expect(await within(again).findByRole('button', { name: 'Rename Sport' })).toBeVisible()
  })
})
