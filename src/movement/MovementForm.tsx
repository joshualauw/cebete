import { Box, Button, chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { type ReactElement, type SubmitEvent, useEffect, useId, useRef, useState } from 'react'

import { fromDateTimeFieldValue, toDateTimeFieldValue } from '@/mood/format'
import { NOTE_MAX_LENGTH } from '@/mood/types'
import { InvalidMoodEntryError } from '@/mood/validation'
import MoodLogSection from '@/routine/MoodLogSection'
import { saveWithMood } from '@/routine/moodLink'
import { useMoodLog } from '@/routine/useMoodLog'

import { MovementEntryNotFoundError } from './errors'
import type { Exercise } from './exercises'
import ExercisePicker from './ExercisePicker'
import { addMovementEntry, updateMovementEntry } from './repository'
import { MAX_EXERCISES, type MovementEntry } from './types'
import { InvalidMovementEntryError } from './validation'

type MovementFormProps = {
  /** Called when the form should close, after a successful save or when the user cancels. */
  onDone: () => void
  /** Called after a save succeeds, just before the form closes. */
  onSaved?: () => void
  /** The entry to change. Without it the form adds a new entry. */
  entry?: MovementEntry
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
 * The form for a workout: when it happened, one to three exercises, and an optional note. A new
 * entry starts at the current moment. Given an entry it edits that entry instead, starting from
 * its values.
 */
export default function MovementForm({ onDone, onSaved, entry }: MovementFormProps): ReactElement {
  const id = useId()
  const titleId = `${id}-title`
  const timeId = `${id}-time`
  const noteId = `${id}-note`
  const noteCountId = `${id}-note-count`
  const saveHintId = `${id}-save-hint`

  const [chosen, setChosen] = useState<readonly Exercise[]>(entry?.exercises ?? [])
  const [note, setNote] = useState(entry?.note ?? '')
  // The field only shows the minute, so a time the user did not change keeps its exact value: the
  // saved one when editing, and for a new entry the moment of saving, as in the mood log.
  const [initialTime] = useState(() => toDateTimeFieldValue(entry?.movedAt ?? Date.now()))
  const [time, setTime] = useState(initialTime)
  const [saving, setSaving] = useState(false)
  const [gone, setGone] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const moodLog = useMoodLog({
    tracker: 'movement',
    ...(entry ? { entry: { id: entry.id, moment: entry.movedAt, note: entry.note } } : {}),
  })

  const noneChosen = chosen.length === 0

  // Move focus into the form when it opens, so keyboard and screen reader users land in it.
  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  /** Choose an exercise, or remove it if it is already chosen. */
  function toggleExercise(exercise: Exercise): void {
    setChosen((current) => {
      if (current.includes(exercise)) {
        return current.filter((other) => other !== exercise)
      }

      return current.length >= MAX_EXERCISES ? current : [...current, exercise]
    })
  }

  async function save(): Promise<void> {
    if (noneChosen || saving || !moodLog.canSave) {
      return
    }

    setSaving(true)
    setErrorMessage(null)

    try {
      const untouched = entry?.movedAt ?? Date.now()
      const changes = {
        movedAt: time === initialTime ? untouched : fromDateTimeFieldValue(time),
        exercises: chosen,
        note,
      }

      await saveWithMood({
        tracker: 'movement',
        save: () => (entry ? updateMovementEntry(entry.id, changes) : addMovementEntry(changes)),
        momentOf: (saved) => saved.movedAt,
        mood: moodLog.action(),
      })
      onSaved?.()
      onDone()
    } catch (error) {
      if (error instanceof MovementEntryNotFoundError) {
        setGone(true)
        setErrorMessage(error.message)
      } else if (
        error instanceof InvalidMovementEntryError ||
        error instanceof InvalidMoodEntryError
      ) {
        setErrorMessage(error.message)
      } else {
        console.error('Movement entry could not be saved', error)
        setErrorMessage(SAVE_FAILED)
      }
      // Everything the user chose and typed stays in the form, so they can simply try again.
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

          <ExercisePicker selected={chosen} onToggle={toggleExercise} disabled={gone} />

          <Box>
            <chakra.label htmlFor={timeId} display="block" mb="2" fontWeight="semibold">
              Date and time
            </chakra.label>
            <chakra.input
              id={timeId}
              type="datetime-local"
              value={time}
              disabled={gone}
              onChange={(event) => {
                setTime(event.target.value)
              }}
              minH="12"
              px="3"
              {...fieldStyles}
            />
          </Box>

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

          <Stack gap="2">
            <Flex gap="3">
              {gone ? null : (
                <Button
                  type="submit"
                  size="lg"
                  minH="12"
                  flex="1"
                  disabled={noneChosen || saving || !moodLog.canSave}
                  aria-describedby={noneChosen ? saveHintId : undefined}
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
            {noneChosen ? (
              <Text id={saveHintId} fontSize="sm" color="fg.muted">
                Choose what you did to save your entry.
              </Text>
            ) : null}
          </Stack>
        </Stack>
      </chakra.form>
    </Box>
  )
}
