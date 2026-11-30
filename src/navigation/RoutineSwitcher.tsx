import { chakra, Flex } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import type { IconType } from 'react-icons'
import { LuBookOpen, LuDumbbell, LuMoon } from 'react-icons/lu'
import { useLocation } from 'react-router'

import { isCurrentSection } from './current'
import { paths } from './paths'
import SwitcherTab from './SwitcherTab'

type Tracker = {
  readonly label: string
  readonly path: string
  readonly icon: IconType
}

const trackers: readonly Tracker[] = [
  { label: 'Sleep', path: paths.sleep, icon: LuMoon },
  { label: 'Movement', path: paths.movement, icon: LuDumbbell },
  { label: 'Downtime', path: paths.downtime, icon: LuBookOpen },
]

/**
 * The tabs that switch between the trackers sharing the Routine section, at the top of each of
 * them. Each tab is a link, because choosing one opens another address, and the current one is
 * marked for assistive technology as well as shown. The three tabs share the row equally.
 */
export default function RoutineSwitcher(): ReactElement {
  const { pathname } = useLocation()

  return (
    <chakra.nav aria-label="Routine">
      <Flex>
        {trackers.map(({ label, path, icon }) => (
          <SwitcherTab
            key={path}
            label={label}
            path={path}
            icon={icon}
            current={isCurrentSection(path, pathname)}
          />
        ))}
      </Flex>
    </chakra.nav>
  )
}
