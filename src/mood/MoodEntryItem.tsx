import { Box, Button, chakra, Flex, Stack, Text, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { LuPencil, LuTrash2 } from 'react-icons/lu'

import type { ChipId } from '@/chips/types'
import { landedScrollMarginBottom, landedStyle, useJumpFocus } from '@/navigation/useJumpFocus'

import { formatEntryTime, joinEmotionLabels } from './format'
import MoodSourceLine from './MoodSourceLine'
import { deleteMoodEntry } from './repository'
import { INTENSITY_MAX, type MoodEntry } from './types'

type MoodEntryItemProps = {
  entry: MoodEntry
  /** The label of an emotion by its id. */
  labelOf: (id: ChipId) => string
  /** Called after the entry has been deleted. */
  onDeleted: () => void
  /** Called when the user chooses Edit. Without it the entry has no Edit action. */
  onEdit?: () => void
  /** Switches the Edit action off, for example while a form is open. */
  editDisabled?: boolean
  /** Moves focus to the Edit action when the entry appears, after its form was closed. */
  focusEdit?: boolean
  /** Whether this card is the one the user was sent to. It then takes focus once. */
  jumpTarget?: boolean
  /** Called once the card has taken focus, so the list forgets the request. */
  onJumped?: () => void
}

const DELETE_FAILED = 'This entry could not be deleted right now. Please try again.'

/** One mood entry: each emotion with its rating, the note if any, and when it was recorded. */
export default function MoodEntryItem({
  entry,
  labelOf,
  onDeleted,
  onEdit,
  editDisabled = false,
  focusEdit = false,
  jumpTarget = false,
  onJumped,
}: MoodEntryItemProps): ReactElement {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLLIElement>(null)
  const wasConfirming = useRef(false)

  const labels = joinEmotionLabels(entry.emotions, labelOf)
  const time = formatEntryTime(entry.createdAt)

  // Coming back from the edit form, put focus on the Edit action so the user keeps their place.
  useEffect(() => {
    if (focusEdit) {
      editRef.current?.focus()
    }
  }, [focusEdit])

  useJumpFocus(cardRef, jumpTarget, onJumped)

  // Focus the safe choice when the question opens, and return to Delete when it is dismissed.
  useEffect(() => {
    if (confirming) {
      keepRef.current?.focus()
    } else if (wasConfirming.current) {
      deleteRef.current?.focus()
    }
    wasConfirming.current = confirming
  }, [confirming])

  async function confirmDelete(): Promise<void> {
    setDeleting(true)
    setErrorMessage(null)

    try {
      await deleteMoodEntry(entry.id)
      onDeleted()
    } catch (error) {
      console.error('Mood entry could not be deleted', error)
      // The entry and the question stay, so the user can simply try again.
      setErrorMessage(DELETE_FAILED)
      setDeleting(false)
    }
  }

  return (
    <Box
      as="li"
      ref={cardRef}
      tabIndex={-1}
      outline="none"
      scrollMarginTop="6"
      scrollMarginBottom={landedScrollMarginBottom}
      css={landedStyle}
      bg="bg"
      borderWidth="1px"
      borderColor="border"
      borderRadius="xl"
      p="4"
    >
      <Stack gap="1">
        {entry.emotions.map(({ emotion, intensity }) => (
          <Flex key={emotion} justify="space-between" align="baseline" gap="3">
            <Text fontSize="lg" fontWeight="semibold" color="colorPalette.fg">
              {labelOf(emotion)}
            </Text>
            <Text fontSize="sm" color="fg.muted">
              <VisuallyHidden>Intensity </VisuallyHidden>
              {intensity}/{INTENSITY_MAX}
            </Text>
          </Flex>
        ))}
      </Stack>
      {entry.note ? (
        <Text mt="2" whiteSpace="pre-wrap" overflowWrap="anywhere">
          {entry.note}
        </Text>
      ) : null}
      {entry.source ? <MoodSourceLine source={entry.source} /> : null}

      {confirming ? (
        <Box mt="3" role="group" aria-label={`Delete the ${labels} entry from ${time}`}>
          <Text fontWeight="semibold">Delete this entry? This cannot be undone.</Text>
          {errorMessage ? (
            <Box role="alert" mt="2" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
              {errorMessage}
            </Box>
          ) : null}
          <Flex mt="3" gap="2">
            <Button
              ref={keepRef}
              variant="outline"
              minH="12"
              flex="1"
              disabled={deleting}
              onClick={() => {
                setConfirming(false)
                setErrorMessage(null)
              }}
            >
              Keep
            </Button>
            <Button
              colorPalette="red"
              minH="12"
              flex="1"
              disabled={deleting}
              onClick={() => {
                void confirmDelete()
              }}
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </Button>
          </Flex>
        </Box>
      ) : (
        <Flex mt="2" justify="space-between" align="center" gap="3">
          <chakra.time
            fontSize="sm"
            color="fg.subtle"
            dateTime={new Date(entry.createdAt).toISOString()}
          >
            {time}
          </chakra.time>
          <Flex gap="1">
            {onEdit ? (
              <Button
                ref={editRef}
                variant="ghost"
                minH="12"
                disabled={editDisabled}
                aria-label={`Edit the ${labels} entry from ${time}`}
                onClick={onEdit}
              >
                <LuPencil aria-hidden="true" />
                Edit
              </Button>
            ) : null}
            <Button
              ref={deleteRef}
              variant="ghost"
              minH="12"
              aria-label={`Delete the ${labels} entry from ${time}`}
              onClick={() => {
                setConfirming(true)
              }}
            >
              <LuTrash2 aria-hidden="true" />
              Delete
            </Button>
          </Flex>
        </Flex>
      )}
    </Box>
  )
}
