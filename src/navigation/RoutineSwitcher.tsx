import { chakra, Flex } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import type { IconType } from 'react-icons'
import { LuBookOpen, LuDumbbell, LuMoon } from 'react-icons/lu'
import { Link, useLocation } from 'react-router'

import { isCurrentSection } from './current'
import { paths } from './paths'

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

// The current tab carries aria-current="page", which the style below also uses.
const TabLink = chakra(Link)

/**
 * The tabs that switch between the trackers sharing the Routine section, at the top of each of
 * them. Each tab is a link, because choosing one opens another address, and the current one is
 * marked for assistive technology as well as shown. The three tabs share the row equally.
 */
export default function RoutineSwitcher(): ReactElement {
  const { pathname } = useLocation()

  return (
    <chakra.nav aria-label="Routine">
      <Flex borderBottomWidth="1px" borderColor="border">
        {trackers.map(({ label, path, icon: Icon }) => (
          <TabLink
            key={path}
            to={path}
            aria-current={isCurrentSection(path, pathname) ? 'page' : undefined}
            // Three tabs share the width, so each may shrink below its label's natural size.
            flex="1"
            minW="0"
            px="1"
            whiteSpace="nowrap"
            display="flex"
            alignItems="center"
            justifyContent="center"
            gap="1.5"
            minH="12"
            // The underline of the current tab sits on the row's own line. It is transparent on
            // the others, so nothing moves when the current tab changes.
            borderBottomWidth="3px"
            borderBottomColor="transparent"
            marginBottom="-1px"
            // A smaller label on the narrowest phones, where icon and label would not fit.
            fontSize="xs"
            css={{ '@media (min-width: 22.5rem)': { fontSize: 'sm' } }}
            fontWeight="medium"
            color="fg.muted"
            textDecoration="none"
            _currentPage={{
              color: 'colorPalette.fg',
              borderBottomColor: 'colorPalette.solid',
              fontWeight: 'bold',
            }}
            _focusVisible={{
              outline: '2px solid',
              outlineColor: 'colorPalette.focusRing',
              outlineOffset: '-2px',
            }}
          >
            {/* Sized in em, so the icon shrinks together with the label. */}
            <Icon aria-hidden="true" focusable="false" size="1.25em" />
            <span>{label}</span>
          </TabLink>
        ))}
      </Flex>
    </chakra.nav>
  )
}
