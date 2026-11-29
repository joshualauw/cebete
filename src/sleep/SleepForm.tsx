import { Box, Button, chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { type ReactElement, type SubmitEvent, useEffect, useId, useRef, useState } from 'react'

import { fromDateTimeFieldValue, toDateTimeFieldValue } from '@/mood/format'
import { NOTE_MAX_LENGTH } from '@/mood/types'
import { InvalidMoodEntryError } from '@/mood/validation'
import MoodLogSection from '@/routine/MoodLogSection'
import { saveWithMood } from '@/routine/moodLink'
import { useMoodLog } from '@/routine/useMoodLog'

import { defaultBedTime } from './defaults'
import { formatDuration, timeAsleep } from './duration'
import { SleepEntryNotFoundError } from './errors'
import { addSleepEntry, updateSleepEntry } from './repository'
import type { SleepEntry } from './types'
import { InvalidSleepEntryError } from './validation'

type SleepFormProps = {
  /** Called when the form should close, after a successful save or when the user cancels. */
  onDone: () => void
  /** Called after a save succeeds, just before the form closes. */
  onSaved?: () => void
  /** The entry to change. Without it the form adds a new entry. */
  entry?: SleepEntry
}

const SAVE_FAILED = 'Your entry could not be saved right now. Please try again.'

const fieldStyles = {
  width: 'full',
  borderWidth: '1px',
  borderColor: 'border.emphasized',
  borderRadius: 'lg',
  bg: 'bg',
  _focusVisible: {
    outline: '2px solid',
    outlineColor: 'colorPalette.focusRing',
    outlineOffset: '2px',
  },
} as const

/**
 * The form for a night: when the user went to bed, when they woke up, and an optional note. Adding
 * is made for the morning, so it opens with wake-up at the current moment and bed time at last
 * night. Given an entry it edits that entry instead, starting from its values.
 */
export default function SleepForm({ onDone, onSaved, entry }: SleepFormProps): ReactElement {
  const id = useId()
  const titleId = `${id}-title`
  const bedId = `${id}-bed`
  const wakeId = `${id}-wake`
  const noteId = `${id}-note`
  const noteCountId = `${id}-note-count`

  // The fields only show the minute, so a time the user did not change keeps its exact value: the
  // saved one when editing, and for a new entry's wake-up the moment of saving, as in the mood log.
  const [openedBedTime] = useState(() => entry?.bedTime ?? defaultBedTime(Date.now()))
  const [initialBed] = useState(() => toDateTimeFieldValue(openedBedTime))
  const [initialWake] = useState(() => toDateTimeFieldValue(entry?.wakeTime ?? Date.now()))
  const [bed, setBed] = useState(initialBed)
  const [wake, setWake] = useState(initialWake)
  const [note, setNote] = useState(entry?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [gone, setGone] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  // A mood made from a night is about waking up, so it takes the wake-up time.
  const moodLog = useMoodLog({
    tracker: 'sleep',
    ...(entry ? { entry: { id: entry.id, moment: entry.wakeTime, note: entry.note } } : {}),
  })

  const bedTime = bed === initialBed ? openedBedTime : fromDateTimeFieldValue(bed)
  const shownBedTime = fromDateTimeFieldValue(bed)
  const shownWakeTime = fromDateTimeFieldValue(wake)
  const asleep =
    shownWakeTime > shownBedTime ? formatDuration(timeAsleep(shownBedTime, shownWakeTime)) : null

  // Move focus into the form when it opens, so keyboard and screen reader users land in it.
  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  function untouchedWakeTime(): number {
    return entry?.wakeTime ?? Date.now()
  }

  async function save(): Promise<void> {
    if (saving || !moodLog.canSave) {
      return
    }

    setSaving(true)
    setErrorMessage(null)

    try {
      const changes = {
        bedTime,
        wakeTime: wake === initialWake ? untouchedWakeTime() : fromDateTimeFieldValue(wake),
        note,
      }

      await saveWithMood({
        tracker: 'sleep',
        save: () => (entry ? updateSleepEntry(entry.id, changes) : addSleepEntry(changes)),
        momentOf: (saved) => saved.wakeTime,
        mood: moodLog.action(),
      })
      onSaved?.()
      onDone()
    } catch (error) {
      if (error instanceof SleepEntryNotFoundError) {
        setGone(true)
        setErrorMessage(error.message)
      } else if (
        error instanceof InvalidSleepEntryError ||
        error instanceof InvalidMoodEntryError
      ) {
        setErrorMessage(error.message)
      } else {
        console.error('Sleep entry could not be saved', error)
        setErrorMessage(SAVE_FAILED)
      }
      // Everything the user typed stays in the form, so they can simply try again.
      setSaving(false)
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault()
    void save()
  }

  return (
    <Box
      as="section"
      bg="bg"
      borderWidth="1px"
      borderColor="border"
      borderRadius="xl"
      p="5"
      aria-labelledby={titleId}
    >
      <chakra.form onSubmit={handleSubmit}>
        <Stack gap="6">
          <Heading
            as="h2"
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            size="lg"
            color="colorPalette.fg"
            outline="none"
          >
            {entry ? 'Edit entry' : 'New entry'}
          </Heading>

          <Box>
            <chakra.label htmlFor={bedId} display="block" mb="2" fontWeight="semibold">
              Went to bed
            </chakra.label>
            <chakra.input
              id={bedId}
              type="datetime-local"
              value={bed}
              disabled={gone}
              onChange={(event) => {
                setBed(event.target.value)
              }}
              minH="12"
              px="3"
              {...fieldStyles}
            />
          </Box>

          <Box>
            <chakra.label htmlFor={wakeId} display="block" mb="2" fontWeight="semibold">
              Woke up
            </chakra.label>
            <chakra.input
              id={wakeId}
              type="datetime-local"
              value={wake}
              disabled={gone}
              onChange={(event) => {
                setWake(event.target.value)
              }}
              minH="12"
              px="3"
              {...fieldStyles}
            />
          </Box>

          <Text fontWeight="semibold" color="colorPalette.fg">
            {asleep === null
              ? 'Choose a wake-up time after your bed time to see how long you slept.'
              : `Time asleep: ${asleep}`}
          </Text>

          <Box>
            <chakra.label htmlFor={noteId} display="block" mb="2" fontWeight="semibold">
              Note (optional)
            </chakra.label>
            <chakra.textarea
              id={noteId}
              value={note}
              disabled={gone}
              onChange={(event) => {
                setNote(event.target.value)
              }}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              aria-describedby={noteCountId}
              p="3"
              {...fieldStyles}
            />
            <Text id={noteCountId} mt="1" textAlign="end" fontSize="sm" color="fg.muted">
              {note.length}/{NOTE_MAX_LENGTH}
            </Text>
          </Box>

          <MoodLogSection log={moodLog} disabled={gone} />

          {errorMessage ? (
            <Box role="alert" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
              {errorMessage}
            </Box>
          ) : null}

          <Flex gap="3">
            {gone ? null : (
              <Button
                type="submit"
                size="lg"
                minH="12"
                flex="1"
                disabled={saving || !moodLog.canSave}
              >
                {saving ? 'Saving…' : 'Save'}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="lg"
              minH="12"
              disabled={saving}
              onClick={onDone}
            >
              Cancel
            </Button>
          </Flex>
        </Stack>
      </chakra.form>
    </Box>
  )
}
