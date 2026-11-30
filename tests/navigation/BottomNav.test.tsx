import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import BottomNav from '@/navigation/BottomNav'
import { bottomNavHeight } from '@/navigation/layout'
import { renderWithProviders } from '@tests/helpers/render'

function currentSections(): (string | null)[] {
  return screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
}

describe('BottomNav', () => {
  it('is a labelled navigation landmark', () => {
    renderWithProviders(<BottomNav />)

    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('offers Home, Mood, Thoughts, Routine and Settings, in that order', () => {
    renderWithProviders(<BottomNav />)

    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')

    expect(links.map((link) => link.textContent)).toEqual([
      'Home',
      'Mood',
      'Thoughts',
      'Routine',
      'Settings',
    ])
  })

  it('points each item at its own section address', () => {
    renderWithProviders(<BottomNav />)

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Mood' })).toHaveAttribute('href', '/mood')
    expect(screen.getByRole('link', { name: 'Thoughts' })).toHaveAttribute('href', '/thoughts')
    expect(screen.getByRole('link', { name: 'Routine' })).toHaveAttribute('href', '/routine')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it.each([
    ['/', 'Home'],
    ['/mood', 'Mood'],
    ['/thoughts', 'Thoughts'],
    ['/routine', 'Routine'],
    ['/routine/sleep', 'Routine'],
    ['/settings', 'Settings'],
    ['/settings/chips', 'Settings'],
  ])('marks only the current section as current at %s', (route, section) => {
    renderWithProviders(<BottomNav />, route)

    expect(currentSections()).toEqual([section])
  })

  it('keeps Thoughts current on the address of one record, and Home not', () => {
    renderWithProviders(<BottomNav />, '/thoughts/7')

    expect(currentSections()).toEqual(['Thoughts'])
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('keeps Routine current on the sleep screen below it, and Home not', () => {
    renderWithProviders(<BottomNav />, '/routine/sleep')

    expect(currentSections()).toEqual(['Routine'])
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('keeps Home current on the coping library, which has no item of its own', () => {
    renderWithProviders(<BottomNav />, '/coping')

    expect(currentSections()).toEqual(['Home'])
  })

  it('keeps Home current on the settle screen, which has no item of its own', () => {
    renderWithProviders(<BottomNav />, '/settle')

    expect(currentSections()).toEqual(['Home'])
  })

  it('does not treat Home as current on another section', () => {
    renderWithProviders(<BottomNav />, '/mood')

    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('keeps the decorative icons away from assistive technology', () => {
    renderWithProviders(<BottomNav />)

    const icons = screen.getByRole('navigation', { name: 'Main' }).querySelectorAll('svg')

    expect(icons).toHaveLength(5)
    for (const icon of icons) {
      expect(icon).toHaveAttribute('aria-hidden', 'true')
    }
  })
})

describe('BottomNav: with five items on a phone', () => {
  it('keeps every item a link with its own visible label, so none is reduced to an icon', () => {
    renderWithProviders(<BottomNav />)

    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')

    expect(links).toHaveLength(5)
    for (const link of links) {
      expect(link).toHaveAccessibleName(link.textContent)
      expect(link.textContent).not.toBe('')
    }
  })

  it('keeps the bar at least 56 px tall, so every item is easy to tap', () => {
    const REM_IN_PX = 16
    const height = Number.parseFloat(bottomNavHeight) * REM_IN_PX

    expect(bottomNavHeight.endsWith('rem')).toBe(true)
    expect(height).toBeGreaterThanOrEqual(56)
  })
})
