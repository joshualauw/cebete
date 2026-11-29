import type { IconType } from 'react-icons'
import { LuCalendarClock, LuHouse, LuMessageCircle, LuSettings, LuSmile } from 'react-icons/lu'

import { paths } from './paths'

export type NavItem = {
  readonly label: string
  readonly path: string
  readonly icon: IconType
}

/** The sections shown in the bottom bar, in order. At most five fit comfortably, and all five are used. */
export const navItems: readonly NavItem[] = [
  { label: 'Home', path: paths.home, icon: LuHouse },
  { label: 'Mood', path: paths.mood, icon: LuSmile },
  { label: 'Thoughts', path: paths.thoughts, icon: LuMessageCircle },
  { label: 'Routine', path: paths.routine, icon: LuCalendarClock },
  { label: 'Settings', path: paths.settings, icon: LuSettings },
]
