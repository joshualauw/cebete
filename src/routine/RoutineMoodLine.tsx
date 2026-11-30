import { chakra, Flex, VisuallyHidden } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { Link } from 'react-router'

import type { ChipId } from '@/chips/types'
import { joinEmotionLabels } from '@/mood/format'
import { INTENSITY_MAX, type MoodEntry } from '@/mood/types'
import { focusEntryRequest } from '@/navigation/focusEntry'
import { paths } from '@/navigation/paths'

type RoutineMoodLineProps = {
  /** The mood entry that was logged with the routine entry. */
  mood: MoodEntry
  /** The label of an emotion by its id, or nothing until the names are known. */
  labelOf: ((id: ChipId) => string) | undefined
}

const SeeLink = chakra(Link)

/**
 * A quiet line on a routine card showing how the user felt: each emotion with its rating as a
 * small, softly tinted chip, and a link to that mood entry. The mood's note is not repeated, since
 * it is the card's own note.
 */
export default function RoutineMoodLine({
  mood,
  labelOf,
}: RoutineMoodLineProps): ReactElement | null {
  // The line waits for the emotion names, so an id never flashes before its label.
  if (labelOf === undefined) {
    return null
  }

  return (
    <Flex mt="2" align="center" wrap="wrap" columnGap="2" rowGap="1">
      <chakra.span fontSize="sm" color="fg.muted">
        Mood
      </chakra.span>
      {mood.emotions.map(({ emotion, intensity }) => (
        <chakra.span
          key={emotion}
          display="inline-flex"
          alignItems="baseline"
          gap="1"
          px="2.5"
          py="0.5"
          borderRadius="full"
          bg="colorPalette.subtle"
          color="colorPalette.fg"
          fontSize="xs"
          fontWeight="medium"
        >
          {/* Real spaces, so the chip reads as words; a flex container ignores them visually. */}
          {labelOf(emotion)} <chakra.span fontWeight="bold">{intensity}</chakra.span>{' '}
          <VisuallyHidden>out of {INTENSITY_MAX}</VisuallyHidden>
        </chakra.span>
      ))}
      <SeeLink
        to={paths.mood}
        state={focusEntryRequest(mood.id)}
        aria-label={`See the mood entry: ${joinEmotionLabels(mood.emotions, labelOf)}`}
        display="inline-flex"
        alignItems="center"
        minH="12"
        px="2"
        ml="auto"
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
        See mood
      </SeeLink>
    </Flex>
  )
}
