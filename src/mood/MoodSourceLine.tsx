import { chakra, Flex, Text } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { Link } from 'react-router'

import { focusEntryRequest } from '@/navigation/focusEntry'
import { sourcePath } from '@/routine/sources'
import { useSourceDescription } from '@/routine/useSourceDescription'

import type { MoodSource } from './source'

type MoodSourceLineProps = {
  source: MoodSource
}

const SeeLink = chakra(Link)

/**
 * Where a mood entry came from, as a muted line such as "From Downtime · Gaming, 45 min", with a
 * link that opens that routine entry. It shows only when that entry is found, so a deleted or
 * unreadable one leaves no trace, and the link is never one that cannot be followed.
 */
export default function MoodSourceLine({ source }: MoodSourceLineProps): ReactElement | null {
  const state = useSourceDescription(source)

  if (state.status !== 'found') {
    return null
  }

  return (
    <Flex mt="2" align="center" justify="space-between" gap="3">
      <Text fontSize="sm" color="fg.muted" overflowWrap="anywhere">
        {`From ${state.label} · ${state.description}`}
      </Text>
      <SeeLink
        to={sourcePath(source.tracker)}
        state={focusEntryRequest(source.id)}
        aria-label={`See the ${state.label} entry: ${state.description}`}
        display="inline-flex"
        alignItems="center"
        minH="12"
        px="2"
        flexShrink="0"
        fontSize="sm"
        fontWeight="medium"
        color="colorPalette.fg"
        textDecoration="underline"
        _focusVisible={{
          outline: '2px solid',
          outlineColor: 'colorPalette.focusRing',
          outlineOffset: '2px',
        }}
      >
        See entry
      </SeeLink>
    </Flex>
  )
}
