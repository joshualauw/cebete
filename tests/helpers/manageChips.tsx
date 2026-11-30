import { fireEvent, type RenderResult, screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'

import type { ChipList } from '@/chips/types'
import { paths } from '@/navigation/paths'
import ManageChipsScreen from '@/screens/ManageChipsScreen'
import { renderWithProviders } from '@tests/helpers/render'

export type ChipTabTitle = 'Exercises' | 'Activities' | 'Emotions'

type Tab = { readonly list: ChipList; readonly title: ChipTabTitle; readonly path: string }

const tabs: readonly Tab[] = [
  { list: 'exercise', title: 'Exercises', path: paths.manageChipsExercises },
  { list: 'activity', title: 'Activities', path: paths.manageChipsActivities },
  { list: 'emotion', title: 'Emotions', path: paths.manageChipsEmotions },
]

/** The Manage chips screen on its own, with the three tab addresses, opened on one tab. */
export function renderManageChips(open: ChipTabTitle = 'Exercises'): RenderResult {
  const start = tabs.find((tab) => tab.title === open)

  return renderWithProviders(
    <Routes>
      {tabs.map((tab) => (
        <Route key={tab.path} path={tab.path} element={<ManageChipsScreen list={tab.list} />} />
      ))}
    </Routes>,
    start?.path ?? paths.manageChipsExercises,
  )
}

/** Opens a tab the way the user would, and waits for its list to show. */
export async function switchToTab(title: ChipTabTitle): Promise<void> {
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Chip lists' })).getByRole('link', {
      name: title,
    }),
  )
  await screen.findByRole('region', { name: title })
}
