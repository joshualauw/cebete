import { NOTE_MAX_LENGTH } from '@/mood/types'

import { MAX_SLEEP_MS, type NewSleepEntry, type SleepEntry } from './types'

export type InvalidSleepEntryField =
  'entry' | 'bedTime' | 'wakeTime' | 'length' | 'note' | 'overlap'

/** Thrown when an entry breaks a rule. Nothing is saved when this happens. */
export class InvalidSleepEntryError extends Error {
  readonly field: InvalidSleepEntryField

  constructor(field: InvalidSleepEntryField, message: string) {
    super(message)
    this.name = 'InvalidSleepEntryError'
    this.field = field
  }
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Every rule except "not in the future", which only matters when the user enters a time. */
function checkShape(input: unknown): NewSleepEntry {
  if (typeof input !== 'object' || input === null) {
    throw new InvalidSleepEntryError('entry', 'A sleep entry must be an object.')
  }

  const bedTime = 'bedTime' in input ? input.bedTime : undefined
  const wakeTime = 'wakeTime' in input ? input.wakeTime : undefined
  const note = 'note' in input ? input.note : undefined

  if (!isTime(bedTime)) {
    throw new InvalidSleepEntryError('bedTime', 'Choose a valid bed time.')
  }

  if (!isTime(wakeTime)) {
    throw new InvalidSleepEntryError('wakeTime', 'Choose a valid wake-up time.')
  }

  if (wakeTime <= bedTime) {
    throw new InvalidSleepEntryError('wakeTime', 'The wake-up time must be after the bed time.')
  }

  if (wakeTime - bedTime > MAX_SLEEP_MS) {
    throw new InvalidSleepEntryError('length', 'One entry can cover at most 24 hours.')
  }

  if (note !== undefined && typeof note !== 'string') {
    throw new InvalidSleepEntryError('note', 'The note must be text.')
  }

  const trimmedNote = note?.trim()

  if (trimmedNote !== undefined && trimmedNote.length > NOTE_MAX_LENGTH) {
    throw new InvalidSleepEntryError(
      'note',
      `The note can be at most ${String(NOTE_MAX_LENGTH)} characters.`,
    )
  }

  // An empty note is no note: it is left out instead of being saved as an empty string.
  return trimmedNote ? { bedTime, wakeTime, note: trimmedNote } : { bedTime, wakeTime }
}

/**
 * Checks an entry against the rules and returns a clean copy of it, built from the checked
 * fields only. The wake-up time must be after the bed time, not in the future, and at most 24
 * hours later; the note is at most as long as a mood note, and a blank one is left out.
 */
export function validateSleepEntry(input: unknown): NewSleepEntry {
  const entry = checkShape(input)

  if (entry.wakeTime > Date.now()) {
    throw new InvalidSleepEntryError('wakeTime', 'The wake-up time cannot be in the future.')
  }

  return entry
}

/**
 * Tells whether something read back from storage is a complete, valid sleep entry. Anything
 * else, such as a damaged row, is left out of the list instead of breaking it.
 */
export function isSleepEntry(value: unknown): value is SleepEntry {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  if (!('id' in value) || typeof value.id !== 'number') {
    return false
  }

  try {
    checkShape(value)
  } catch (error) {
    if (error instanceof InvalidSleepEntryError) {
      return false
    }
    throw error
  }

  return true
}

/** Whether two sleeps share any time. One may start exactly when the other ends. */
export function overlaps(a: NewSleepEntry, b: NewSleepEntry): boolean {
  return a.bedTime < b.wakeTime && b.bedTime < a.wakeTime
}
