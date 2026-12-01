import { fireEvent, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { describe, expect, it } from 'vitest'

import App from '@/App'
import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import { oneEmotion } from '@tests/helpers/mood'
import { renderWithProviders } from '@tests/helpers/render'

/** Shows the current address, so tests can see where the app ended up. */
function CurrentAddress(): ReactElement {
  const { pathname } = useLocation()

  return <p data-testid="address">{pathname}</p>
}

/** A stand-in for the browser's Back button. */
function BackButton(): ReactElement {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() => {
        void navigate(-1)
      }}
    >
      Back
    </button>
  )
}

function renderAppAt(route: string): void {
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
      <BackButton />
    </>,
    route,
  )
}

describe('App sections', () => {
  it('shows the home screen at the root address', () => {
    renderAppAt('/')

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'cebete' })).toBeInTheDocument()
  })

  it('opens straight onto the Mood section when the page is loaded there', async () => {
    renderAppAt('/mood')

    expect(screen.getByRole('heading', { level: 1, name: 'Mood' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('/mood')
    // The mood log has its own screen now, not the placeholder.
    expect(await screen.findByText(/no entries yet/i)).toBeInTheDocument()
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument()
  })

  it('opens straight onto the Thoughts section when the page is loaded there', async () => {
    renderAppAt('/thoughts')

    expect(screen.getByRole('heading', { level: 1, name: 'Thoughts' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('/thoughts')
    expect(await screen.findByText(/no thought records yet/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Thoughts' })).toHaveAttribute('aria-current', 'page')
  })

  it('opens straight onto the Settings section when the page is loaded there', () => {
    renderAppAt('/settings')

    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Backup' })).toBeInTheDocument()
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('/settings')
  })

  it('opens straight onto the coping library, with Home still highlighted in the bar', async () => {
    // A new library starts with its starter items, and this test looks at an empty one.
    await db.copingItems.clear()
    renderAppAt('/coping')

    expect(screen.getByRole('heading', { level: 1, name: 'Coping library' })).toBeInTheDocument()
    expect(await screen.findByText(/no items yet/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Mood' })).not.toHaveAttribute('aria-current')
  })

  it('opens straight onto the settle screen, with Home still highlighted in the bar', () => {
    renderAppAt('/settle')

    expect(screen.getByRole('heading', { level: 1, name: 'Need to settle?' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/settle$/)
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Mood' })).not.toHaveAttribute('aria-current')
  })

  it('opens Settings from the backup reminder on Home', async () => {
    await db.moodEntries.clear()
    await addMoodEntry(oneEmotion('calm', 4))
    renderAppAt('/')

    fireEvent.click(await screen.findByRole('link', { name: 'Back up now' }))

    expect(screen.getByTestId('address')).toHaveTextContent(/^\/settings$/)
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Backup' })).toBeInTheDocument()
  })

  it('opens the settle screen from the card on Home, keeps Home highlighted, and goes back', () => {
    renderAppAt('/')

    fireEvent.click(screen.getByRole('link', { name: 'Need to settle?' }))

    expect(screen.getByTestId('address')).toHaveTextContent(/^\/settle$/)
    expect(screen.getByRole('heading', { level: 1, name: 'Need to settle?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }))

    expect(screen.getByRole('heading', { level: 1, name: 'cebete' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
  })

  it('opens the coping library from the settle screen', () => {
    renderAppAt('/settle')

    fireEvent.click(screen.getByRole('link', { name: 'Edit my coping library' }))

    expect(screen.getByTestId('address')).toHaveTextContent(/^\/coping$/)
    expect(screen.getByRole('heading', { level: 1, name: 'Coping library' })).toBeInTheDocument()
  })

  it('reaches the coping library only through the settle screen, from Home', () => {
    renderAppAt('/')

    expect(screen.queryByRole('link', { name: /coping library/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Need to settle?' }))
    fireEvent.click(screen.getByRole('link', { name: 'Edit my coping library' }))

    expect(screen.getByTestId('address')).toHaveTextContent(/^\/coping$/)
    expect(screen.getByRole('heading', { level: 1, name: 'Coping library' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  })

  it('leaves going back from the coping library to the browser or phone back button', () => {
    renderAppAt('/coping')

    expect(screen.queryByRole('link', { name: 'Back to home' })).not.toBeInTheDocument()
  })

  it('does not show the other sections', () => {
    renderAppAt('/mood')

    expect(screen.queryByRole('heading', { name: 'cebete' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it.each(['/', '/mood', '/thoughts', '/settings', '/nowhere'])(
    'shows the bottom bar on every screen, including %s',
    (route) => {
      renderAppAt(route)

      const bar = screen.getByRole('navigation', { name: 'Main' })

      expect(within(bar).getAllByRole('link')).toHaveLength(4)
    },
  )

  it('opens a section when its bar item is tapped, and highlights it', () => {
    renderAppAt('/')

    fireEvent.click(screen.getByRole('link', { name: 'Mood' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Mood' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/mood$/)
    expect(screen.getByRole('link', { name: 'Mood' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('moves between every section from the bar', () => {
    renderAppAt('/')

    fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Mood' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Mood' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Home' }))
    expect(screen.getByRole('heading', { level: 1, name: 'cebete' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
  })

  it('has no Routine item in the bar', () => {
    renderAppAt('/')

    expect(screen.queryByRole('link', { name: 'Routine' })).not.toBeInTheDocument()
  })

  it.each([
    '/routine',
    '/routine/',
    '/Routine',
    '/routine/sleep',
    '/routine/movement',
    '/routine/downtime',
  ])('sends the old Routine address %s to the home screen', (route) => {
    renderAppAt(route)

    expect(screen.getByRole('heading', { level: 1, name: 'cebete' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
  })

  it('shows the emotion list directly on Manage chips, with Settings highlighted', async () => {
    renderAppAt('/settings/chips')

    expect(await screen.findByRole('region', { name: 'Emotions' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Chip lists' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings', current: 'page' })).toBeInTheDocument()
  })

  it.each(['/settings/chips/exercises', '/settings/chips/activities', '/settings/chips/emotions'])(
    'sends the old Manage chips address %s to the emotion list, replacing its own history entry',
    async (route) => {
      renderAppAt(route)

      expect(await screen.findByRole('region', { name: 'Emotions' })).toBeInTheDocument()
      expect(screen.getByTestId('address')).toHaveTextContent(/^\/settings\/chips$/)
    },
  )

  it.each(['/nowhere', '/mood/extra', '/settings/anything/else'])(
    'sends the unknown address %s to the home screen',
    (route) => {
      renderAppAt(route)

      expect(screen.getByRole('heading', { level: 1, name: 'cebete' })).toBeInTheDocument()
      expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
    },
  )
})
