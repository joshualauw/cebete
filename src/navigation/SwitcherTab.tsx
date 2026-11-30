import { chakra } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import type { IconType } from 'react-icons'
import { Link } from 'react-router'

// The current tab carries aria-current="page", which the style below also uses.
const TabLink = chakra(Link)

type SwitcherTabProps = {
  readonly label: string
  readonly path: string
  readonly icon: IconType
  readonly current: boolean
}

/**
 * One tab of a row that switches between screens, as a link to the screen's own address. The tabs
 * of a row share its width equally, so each may shrink below its label's natural size.
 */
export default function SwitcherTab({
  label,
  path,
  icon: Icon,
  current,
}: SwitcherTabProps): ReactElement {
  return (
    <TabLink
      to={path}
      aria-current={current ? 'page' : undefined}
      flex="1"
      minW="0"
      px="1"
      whiteSpace="nowrap"
      display="flex"
      alignItems="center"
      justifyContent="center"
      gap="1.5"
      minH="12"
      borderRadius="lg"
      // A smaller label on the narrowest phones, where icon and label would not fit.
      fontSize="xs"
      css={{ '@media (min-width: 22.5rem)': { fontSize: 'sm' } }}
      fontWeight="medium"
      color="fg.muted"
      textDecoration="none"
      // The current tab is picked out with a soft tint, as in the bottom bar.
      _currentPage={{
        bg: 'colorPalette.subtle',
        color: 'colorPalette.fg',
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
  )
}
