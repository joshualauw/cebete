import { Box } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router'

import BottomNav from '@/navigation/BottomNav'
import { bottomNavClearance } from '@/navigation/layout'
import { paths } from '@/navigation/paths'
import CopingScreen from '@/screens/CopingScreen'
import HomeScreen from '@/screens/HomeScreen'
import ManageChipsScreen from '@/screens/ManageChipsScreen'
import MoodScreen from '@/screens/MoodScreen'
import SettingsScreen from '@/screens/SettingsScreen'
import SettleScreen from '@/screens/SettleScreen'
import ThoughtRecordScreen from '@/screens/ThoughtRecordScreen'
import ThoughtsScreen from '@/screens/ThoughtsScreen'

export default function App(): ReactElement {
  return (
    // The bottom padding stops the fixed bar from ever covering the end of a screen.
    <Box minH="100dvh" paddingBottom={bottomNavClearance}>
      <main>
        <Routes>
          <Route path={paths.home} element={<HomeScreen />} />
          <Route path={paths.mood} element={<MoodScreen />} />
          <Route path={paths.thoughts} element={<ThoughtsScreen />} />
          <Route path={paths.thoughtRecord} element={<ThoughtRecordScreen />} />
          <Route path={paths.coping} element={<CopingScreen />} />
          <Route path={paths.settle} element={<SettleScreen />} />
          <Route path={paths.settings} element={<SettingsScreen />} />
          <Route path={paths.manageChips} element={<ManageChipsScreen />} />
          {/* Addresses of the lists that used to have a tab of their own lead here too. */}
          <Route
            path={`${paths.manageChips}/*`}
            element={<Navigate to={paths.manageChips} replace />}
          />
          {/* A mistyped address never shows an empty page. */}
          <Route path="*" element={<Navigate to={paths.home} replace />} />
        </Routes>
      </main>
      <BottomNav />
    </Box>
  )
}
