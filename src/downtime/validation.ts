import { NOTE_MAX_LENGTH } from '@/mood/types'

import { MAX_MINUTES, MIN_MINUTES, type DowntimeEntry, type NewDowntimeEntry } from './types'

export type InvalidDowntimeEntryField = 'entry' | 'doneAt' | 'activity' | 'minutes' | 'note'

/** Thrown when an entry breaks a rule. Nothing is saved when this happens. */
export class InvalidDowntimeEntryError extends Error {
  readonly field: InvalidDowntimeEntryField

  constructor(field: InvalidDowntimeEntryField, message: string) {
    super(message)
    this.name = 'InvalidDowntimeEntryError'
    this.field = field
  }
}

function checkMinutes(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < MIN_MINUTES ||
    value > MAX_MINUTES
  ) {
    throw new InvalidDowntimeEntryError(
      'minutes',
      `Enter a whole number of minutes from ${String(MIN_MINUTES)} to ${String(MAX_MINUTES)}.`,
    )
  }

  return value
}

/** Every rule except "not in the future", which only matters when the user enters a time. */
function checkShape(input: unknown): NewDowntimeEntry {
  if (typeof input !== 'object' || input === null) {
    throw new InvalidDowntimeEntryError('entry', 'A downtime entry must be an object.')
  }

  const doneAt = 'doneAt' in input ? input.doneAt : undefined
  const activity = 'activity' in input ? input.activity : undefined
  const note = 'note' in input ? input.note : undefined

  if (typeof doneAt !== 'number' || !Number.isFinite(doneAt)) {
    throw new InvalidDowntimeEntryError('doneAt', 'Choose a valid date and time.')
  }

  // Whether the activity is a real, offered chip is checked when the entry is saved, since that
  // needs the stored chips.
  if (typeof activity !== 'string' || activity.trim() === '') {
    throw new InvalidDowntimeEntryError('activity', 'Choose an activity from the list.')
  }

  const minutes = checkMinutes('minutes' in input ? input.minutes : undefined)

  if (note !== undefined && typeof note !== 'string') {
    throw new InvalidDowntimeEntryError('note', 'The note must be text.')
  }

  const trimmedNote = note?.trim()

  if (trimmedNote !== undefined && trimmedNote.length > NOTE_MAX_LENGTH) {
    throw new InvalidDowntimeEntryError(
      'note',
      `The note can be at most ${String(NOTE_MAX_LENGTH)} characters.`,
    )
  }

  // An empty note is no note: it is left out instead of being saved as an empty string.
  return trimmedNote
    ? { doneAt, activity, minutes, note: trimmedNote }
    : { doneAt, activity, minutes }
}

/**
 * Checks an entry against the rules and returns a clean copy of it, built from the checked
 * fields only. The time cannot be in the future, an activity must be chosen, the minutes are a
 * whole number from 1 to 720, and the note is at most as long as a mood note, with a blank one
 * left out.
 */
export function validateDowntimeEntry(input: unknown): NewDowntimeEntry {
  const entry = checkShape(input)

  if (entry.doneAt > Date.now()) {
    throw new InvalidDowntimeEntryError('doneAt', 'The date and time cannot be in the future.')
  }

  return entry
}

/**
 * Tells whether something read back from storage is a complete, valid downtime entry. Anything
 * else, such as a damaged row, is left out of the list instead of breaking it. A stored time is
 * not judged by the clock.
 */
export function isDowntimeEntry(value: unknown): value is DowntimeEntry {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  if (!('id' in value) || typeof value.id !== 'number') {
    return false
  }

  try {
    checkShape(value)
  } catch (error) {
    if (error instanceof InvalidDowntimeEntryError) {
      return false
    }
    throw error
  }

  return true
}
