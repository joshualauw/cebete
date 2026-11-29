import { chakra, Flex } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { Link, useLocation } from 'react-router'

import { isCurrentSection } from './current'
import { paths } from './paths'

const trackers = [
  { label: 'Sleep', path: paths.sleep },
  { label: 'Movement', path: paths.movement },
  { label: 'Downtime', path: paths.downtime },
] as const

// The current choice carries aria-current="page", which the style below also uses.
const ChoiceLink = chakra(Link)

/**
 * The choice between the trackers that share the Routine section, at the top of each of them.
 * Each choice is a link, because choosing one opens another address, and the current one is
 * marked for assistive technology as well as shown.
 */
export default function RoutineSwitcher(): ReactElement {
  const { pathname } = useLocation()

  return (
    <chakra.nav aria-label="Routine">
      <Flex gap="2">
        {trackers.map(({ label, path }) => (
          <ChoiceLink
            key={path}
            to={path}
            aria-current={isCurrentSection(path, pathname) ? 'page' : undefined}
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            minH="12"
            px="4"
            borderWidth="1px"
            borderColor="border.emphasized"
            borderRadius="full"
            bg="bg"
            color="fg"
            fontWeight="medium"
            textDecoration="none"
            _currentPage={{
              bg: 'colorPalette.subtle',
              borderColor: 'colorPalette.solid',
              color: 'colorPalette.fg',
              fontWeight: 'bold',
            }}
            _focusVisible={{
              outline: '2px solid',
              outlineColor: 'colorPalette.focusRing',
              outlineOffset: '2px',
            }}
          >
            {label}
          </ChoiceLink>
        ))}
      </Flex>
    </chakra.nav>
  )
}
