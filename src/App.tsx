import { Box } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router'

import BottomNav from '@/navigation/BottomNav'
import { bottomNavClearance } from '@/navigation/layout'
import { paths } from '@/navigation/paths'
import CopingScreen from '@/screens/CopingScreen'
import DowntimeScreen from '@/screens/DowntimeScreen'
import HomeScreen from '@/screens/HomeScreen'
import ManageChipsScreen from '@/screens/ManageChipsScreen'
import MoodScreen from '@/screens/MoodScreen'
import MovementScreen from '@/screens/MovementScreen'
import SettingsScreen from '@/screens/SettingsScreen'
import SettleScreen from '@/screens/SettleScreen'
import SleepScreen from '@/screens/SleepScreen'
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
          {/* Replacing the entry keeps Back from landing on an address that bounces forward again. */}
          <Route path={paths.routine} element={<Navigate to={paths.sleep} replace />} />
          <Route path={paths.sleep} element={<SleepScreen />} />
          <Route path={paths.movement} element={<MovementScreen />} />
          <Route path={paths.downtime} element={<DowntimeScreen />} />
          <Route path={paths.settings} element={<SettingsScreen />} />
          <Route
            path={paths.manageChips}
            element={<Navigate to={paths.manageChipsExercises} replace />}
          />
          <Route
            path={paths.manageChipsExercises}
            element={<ManageChipsScreen list="exercise" />}
          />
          <Route
            path={paths.manageChipsActivities}
            element={<ManageChipsScreen list="activity" />}
          />
          <Route path={paths.manageChipsEmotions} element={<ManageChipsScreen list="emotion" />} />
          <Route
            path={`${paths.manageChips}/*`}
            element={<Navigate to={paths.manageChipsExercises} replace />}
          />
          {/* A mistyped address never shows an empty page. */}
          <Route path="*" element={<Navigate to={paths.home} replace />} />
        </Routes>
      </main>
      <BottomNav />
    </Box>
  )
}
