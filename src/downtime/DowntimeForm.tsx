import { Box, Button, chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { type ReactElement, type SubmitEvent, useEffect, useId, useRef, useState } from 'react'

import { offeredChips, withoutMissingChips } from '@/chips/choices'
import type { ChipId } from '@/chips/types'
import { useChips } from '@/chips/useChips'
import { fromDateTimeFieldValue, toDateTimeFieldValue } from '@/mood/format'
import { NOTE_MAX_LENGTH } from '@/mood/types'
import { InvalidMoodEntryError } from '@/mood/validation'
import MoodLogSection from '@/routine/MoodLogSection'
import { saveWithMood } from '@/routine/moodLink'
import { useMoodLog } from '@/routine/useMoodLog'

import ActivityPicker from './ActivityPicker'
import { DowntimeEntryNotFoundError } from './errors'
import { addDowntimeEntry, updateDowntimeEntry } from './repository'
import type { DowntimeEntry } from './types'
import { InvalidDowntimeEntryError } from './validation'

type DowntimeFormProps = {
  /** Called when the form should close, after a successful save or when the user cancels. */
  onDone: () => void
  /** Called after a save succeeds, just before the form closes. */
  onSaved?: () => void
  /** The entry to change. Without it the form adds a new entry. */
  entry?: DowntimeEntry
}

/** The moment of saving, read only when the user saves, never while the form is drawn. */
function currentMoment(): number {
  return Date.now()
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
 * What the user typed as minutes, as a number. Anything that is not plain digits becomes NaN, so
 * the rules refuse it with their own explanation instead of it being silently reshaped.
 */
function parseMinutes(text: string): number {
  const trimmed = text.trim()

  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/**
 * The form for downtime: when it happened, the one thing the user did, for how many minutes, and
 * an optional note. A new entry starts at the current moment. Given an entry it edits that entry
 * instead, starting from its values.
 */
export default function DowntimeForm({ onDone, onSaved, entry }: DowntimeFormProps): ReactElement {
  const id = useId()
  const titleId = `${id}-title`
  const timeId = `${id}-time`
  const minutesId = `${id}-minutes`
  const noteId = `${id}-note`
  const noteCountId = `${id}-note-count`
  const saveHintId = `${id}-save-hint`

  const activityChips = useChips('activity')
  const [picked, setPicked] = useState<ChipId | undefined>(entry?.activity)
  const [minutes, setMinutes] = useState(entry ? String(entry.minutes) : '')
  const [note, setNote] = useState(entry?.note ?? '')
  // The field only shows the minute, so a time the user did not change keeps its exact value: the
  // saved one when editing, and for a new entry the moment of saving, as in the mood log.
  const [initialTime] = useState(() => toDateTimeFieldValue(entry?.doneAt ?? Date.now()))
  const [time, setTime] = useState(initialTime)
  const [saving, setSaving] = useState(false)
  const [gone, setGone] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const moodLog = useMoodLog({
    tracker: 'downtime',
    ...(entry ? { entry: { id: entry.id, moment: entry.doneAt, note: entry.note } } : {}),
  })

  // A chip deleted meanwhile, in another tab, is dropped from what was chosen, so the form is
  // never stuck on a chip it can neither show nor take back. The entry's own chip stays.
  const [activity] = withoutMissingChips(
    picked === undefined ? [] : [picked],
    activityChips.status === 'ready' ? activityChips.chips : undefined,
    entry ? [entry.activity] : [],
  )

  const incomplete = activity === undefined || minutes.trim() === ''

  // Move focus into the form when it opens, so keyboard and screen reader users land in it.
  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  async function save(): Promise<void> {
    if (activity === undefined || incomplete || saving || !moodLog.canSave) {
      return
    }

    setSaving(true)
    setErrorMessage(null)

    try {
      const untouched = entry?.doneAt ?? currentMoment()
      const changes = {
        doneAt: time === initialTime ? untouched : fromDateTimeFieldValue(time),
        activity,
        minutes: parseMinutes(minutes),
        note,
      }

      await saveWithMood({
        tracker: 'downtime',
        save: () => (entry ? updateDowntimeEntry(entry.id, changes) : addDowntimeEntry(changes)),
        momentOf: (saved) => saved.doneAt,
        mood: moodLog.action(),
      })
      onSaved?.()
      onDone()
    } catch (error) {
      if (error instanceof DowntimeEntryNotFoundError) {
        setGone(true)
        setErrorMessage(error.message)
      } else if (
        error instanceof InvalidDowntimeEntryError ||
        error instanceof InvalidMoodEntryError
      ) {
        setErrorMessage(error.message)
      } else {
        console.error('Downtime entry could not be saved', error)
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

          {activityChips.status === 'error' ? (
            <Box role="status" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
              Your activities could not be loaded right now. Please close the app and open it again.
            </Box>
          ) : (
            <ActivityPicker
              chips={
                activityChips.status === 'ready'
                  ? offeredChips(activityChips.chips, [
                      ...(entry ? [entry.activity] : []),
                      ...(activity === undefined ? [] : [activity]),
                    ])
                  : []
              }
              selected={activity}
              onSelect={setPicked}
              disabled={gone}
            />
          )}

          <Box>
            <chakra.label htmlFor={minutesId} display="block" mb="2" fontWeight="semibold">
              Minutes
            </chakra.label>
            <chakra.input
              id={minutesId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={minutes}
              disabled={gone}
              onChange={(event) => {
                setMinutes(event.target.value)
              }}
              minH="12"
              px="3"
              {...fieldStyles}
            />
          </Box>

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
                  disabled={incomplete || saving || !moodLog.canSave}
                  aria-describedby={incomplete ? saveHintId : undefined}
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
            {incomplete ? (
              <Text id={saveHintId} fontSize="sm" color="fg.muted">
                Choose what you did and how many minutes to save your entry.
              </Text>
            ) : null}
          </Stack>
        </Stack>
      </chakra.form>
    </Box>
  )
}
