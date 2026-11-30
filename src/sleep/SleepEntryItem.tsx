import { Box, Button, chakra, Flex, Text, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { LuPencil } from 'react-icons/lu'

import type { ChipId } from '@/chips/types'
import { formatEntryDate } from '@/mood/format'
import type { MoodEntry } from '@/mood/types'
import { landedScrollMarginBottom, landedStyle, useJumpFocus } from '@/navigation/useJumpFocus'
import AlsoDeleteMoodOption from '@/routine/AlsoDeleteMoodOption'
import RoutineMoodLine from '@/routine/RoutineMoodLine'
import { deleteWithMood } from '@/routine/moodLink'
import ConfirmedRemove from '@/shared/ConfirmedRemove'

import { formatDuration, timeAsleep } from './duration'
import { formatClockTime } from './format'
import { deleteSleepEntry } from './repository'
import type { SleepEntry } from './types'

type SleepEntryItemProps = {
  entry: SleepEntry
  /** Called when the user chooses Edit. */
  onEdit: () => void
  /** Whether the question "Delete this entry?" is open. The list decides, so only one is open. */
  asking: boolean
  onAskDelete: () => void
  onKeep: () => void
  /** Called after the entry has been deleted. */
  onDeleted: () => void
  /** Switches Edit and Delete off, for example while a form or a question is open. */
  actionsDisabled: boolean
  /** Moves focus to the Edit action when the entry appears, after its form was closed. */
  focusEdit: boolean
  /** Whether this card is the one the user was sent to. It then takes focus once. */
  jumpTarget?: boolean
  /** Called once the card has taken focus, so the list forgets the request. */
  onJumped?: () => void
  /** The mood entry logged with this entry, if any. It is shown as a quiet line. */
  mood?: MoodEntry | undefined
  /** The label of an emotion by its id, or nothing until the names are known. */
  emotionLabelOf?: ((id: ChipId) => string) | undefined
}

/** One night: the time asleep, when the user went to bed and woke up, the day, and the note. */
export default function SleepEntryItem({
  entry,
  onEdit,
  asking,
  onAskDelete,
  onKeep,
  onDeleted,
  actionsDisabled,
  focusEdit,
  jumpTarget = false,
  onJumped,
  mood,
  emotionLabelOf,
}: SleepEntryItemProps): ReactElement {
  const editRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLLIElement>(null)
  const [alsoDeleteMood, setAlsoDeleteMood] = useState(false)

  // Coming back from the edit form, put focus on the Edit action so the user keeps their place.
  useEffect(() => {
    if (focusEdit) {
      editRef.current?.focus()
    }
  }, [focusEdit])

  useJumpFocus(cardRef, jumpTarget, onJumped)

  const bedClock = formatClockTime(entry.bedTime)
  const wakeClock = formatClockTime(entry.wakeTime)
  const name = `the sleep entry from ${formatEntryDate(entry.wakeTime)}, ${bedClock} to ${wakeClock}`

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
      <Flex justify="space-between" align="baseline" gap="3">
        <Text fontSize="lg" fontWeight="semibold" color="colorPalette.fg">
          <VisuallyHidden>Time asleep </VisuallyHidden>
          {formatDuration(timeAsleep(entry.bedTime, entry.wakeTime))}
        </Text>
        <chakra.time
          fontSize="sm"
          color="fg.subtle"
          dateTime={new Date(entry.wakeTime).toISOString()}
        >
          {formatEntryDate(entry.wakeTime)}
        </chakra.time>
      </Flex>
      <Text mt="1" color="fg.muted">
        <VisuallyHidden>Went to bed at </VisuallyHidden>
        {bedClock}
        <span aria-hidden="true"> → </span>
        <VisuallyHidden>, woke up at </VisuallyHidden>
        {wakeClock}
      </Text>
      {entry.note ? (
        <Text mt="2" whiteSpace="pre-wrap" overflowWrap="anywhere">
          {entry.note}
        </Text>
      ) : null}
      {mood ? <RoutineMoodLine mood={mood} labelOf={emotionLabelOf} /> : null}

      <Flex mt="2" justify="flex-end" align="center" gap="1">
        {asking ? null : (
          <Button
            ref={editRef}
            variant="ghost"
            minH="12"
            disabled={actionsDisabled}
            aria-label={`Edit ${name}`}
            onClick={onEdit}
          >
            <LuPencil aria-hidden="true" />
            Edit
          </Button>
        )}
        <Box flex={asking ? '1' : undefined}>
          <ConfirmedRemove
            buttonLabel="Delete"
            buttonName={`Delete ${name}`}
            groupLabel={`Delete ${name}`}
            question="Delete this entry? This cannot be undone."
            confirmLabel="Yes, delete"
            progressLabel="Deleting…"
            failedMessage="This entry could not be deleted right now. Please try again."
            logMessage="Sleep entry could not be deleted"
            remove={() =>
              deleteWithMood({
                tracker: 'sleep',
                id: entry.id,
                remove: deleteSleepEntry,
                alsoDeleteMood,
              })
            }
            asking={asking}
            locked={actionsDisabled}
            onAsk={() => {
              setAlsoDeleteMood(false)
              onAskDelete()
            }}
            onKeep={() => {
              setAlsoDeleteMood(false)
              onKeep()
            }}
            onRemoved={onDeleted}
          >
            <AlsoDeleteMoodOption
              tracker="sleep"
              id={entry.id}
              checked={alsoDeleteMood}
              onChange={setAlsoDeleteMood}
            />
          </ConfirmedRemove>
        </Box>
      </Flex>
    </Box>
  )
}
