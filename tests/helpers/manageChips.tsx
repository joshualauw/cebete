import type { RenderResult } from '@testing-library/react'
import { Route, Routes } from 'react-router'

import { paths } from '@/navigation/paths'
import ManageChipsScreen from '@/screens/ManageChipsScreen'
import { renderWithProviders } from '@tests/helpers/render'

/** The Manage chips screen on its own, at its address. */
export function renderManageChips(): RenderResult {
  return renderWithProviders(
    <Routes>
      <Route path={paths.manageChips} element={<ManageChipsScreen />} />
    </Routes>,
    paths.manageChips,
  )
}
