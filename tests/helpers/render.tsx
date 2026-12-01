import { ChakraProvider } from '@chakra-ui/react'
import { render, type RenderResult, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { type InitialEntry, MemoryRouter } from 'react-router'

import { system } from '@/theme/system'

/**
 * Renders a component the way the running app does: inside the cebete theme and a router.
 * Pass `route` to open the app at a given address, as if the user had loaded that page. It can
 * also be an address with a history note, as when the user arrived by a link that carries one.
 */
export function renderWithProviders(ui: ReactElement, route: InitialEntry = '/'): RenderResult {
  return render(
    <ChakraProvider value={system}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </ChakraProvider>,
  )
}

/**
 * Renders a form that offers chips and waits until they have been read from storage, since the
 * picker is empty for a moment first. `role` is how the picker's chips are exposed: checkboxes
 * when several can be chosen, radio buttons when only one can.
 */
export async function renderWithChips(
  ui: ReactElement,
  role: 'checkbox' | 'radio',
  route: InitialEntry = '/',
): Promise<RenderResult> {
  const result = renderWithProviders(ui, route)
  const picker = await screen.findByRole('group', { name: /what did you do/i })

  await within(picker).findAllByRole(role)

  return result
}

/**
 * Renders a form that offers emotions and waits until they have been read from storage, since
 * the picker is empty for a moment first.
 */
export async function renderWithEmotions(
  ui: ReactElement,
  route: InitialEntry = '/',
): Promise<RenderResult> {
  const result = renderWithProviders(ui, route)
  const picker = await screen.findByRole('group', { name: /how are you feeling/i })

  await within(picker).findAllByRole('checkbox')

  return result
}
