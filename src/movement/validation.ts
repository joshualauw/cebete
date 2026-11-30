import type { ChipId } from '@/chips/types'
import { NOTE_MAX_LENGTH } from '@/mood/types'

import { MAX_EXERCISES, type MovementEntry, type NewMovementEntry } from './types'

export type InvalidMovementEntryField = 'entry' | 'movedAt' | 'exercises' | 'note'

/** Thrown when an entry breaks a rule. Nothing is saved when this happens. */
export class InvalidMovementEntryError extends Error {
  readonly field: InvalidMovementEntryField

  constructor(field: InvalidMovementEntryField, message: string) {
    super(message)
    this.name = 'InvalidMovementEntryError'
    this.field = field
  }
}

/**
 * The shape of the chosen exercises. Whether each one is a real, offered chip is checked when the
 * entry is saved, since that needs the stored chips.
 */
function checkExercises(value: unknown): readonly ChipId[] {
  if (!Array.isArray(value)) {
    throw new InvalidMovementEntryError('exercises', 'Choose at least one exercise.')
  }

  const candidates: readonly unknown[] = value

  if (candidates.length < 1 || candidates.length > MAX_EXERCISES) {
    throw new InvalidMovementEntryError(
      'exercises',
      `Choose between 1 and ${String(MAX_EXERCISES)} exercises.`,
    )
  }

  const chosen = candidates.filter((id): id is ChipId => typeof id === 'string' && id.trim() !== '')

  if (chosen.length !== candidates.length) {
    throw new InvalidMovementEntryError('exercises', 'Choose exercises from the list.')
  }

  if (new Set(chosen).size !== chosen.length) {
    throw new InvalidMovementEntryError('exercises', 'Each exercise can be chosen only once.')
  }

  return chosen
}

/** Every rule except "not in the future", which only matters when the user enters a time. */
function checkShape(input: unknown): NewMovementEntry {
  if (typeof input !== 'object' || input === null) {
    throw new InvalidMovementEntryError('entry', 'A movement entry must be an object.')
  }

  const movedAt = 'movedAt' in input ? input.movedAt : undefined
  const note = 'note' in input ? input.note : undefined

  if (typeof movedAt !== 'number' || !Number.isFinite(movedAt)) {
    throw new InvalidMovementEntryError('movedAt', 'Choose a valid date and time.')
  }

  const chosen = checkExercises('exercises' in input ? input.exercises : undefined)

  if (note !== undefined && typeof note !== 'string') {
    throw new InvalidMovementEntryError('note', 'The note must be text.')
  }

  const trimmedNote = note?.trim()

  if (trimmedNote !== undefined && trimmedNote.length > NOTE_MAX_LENGTH) {
    throw new InvalidMovementEntryError(
      'note',
      `The note can be at most ${String(NOTE_MAX_LENGTH)} characters.`,
    )
  }

  // An empty note is no note: it is left out instead of being saved as an empty string.
  return trimmedNote
    ? { movedAt, exercises: chosen, note: trimmedNote }
    : { movedAt, exercises: chosen }
}

/**
 * Checks an entry against the rules and returns a clean copy of it, built from the checked
 * fields only. The time cannot be in the future, one to three different exercises must be
 * chosen, and the note is at most as long as a mood note, with a blank one left out.
 */
export function validateMovementEntry(input: unknown): NewMovementEntry {
  const entry = checkShape(input)

  if (entry.movedAt > Date.now()) {
    throw new InvalidMovementEntryError('movedAt', 'The date and time cannot be in the future.')
  }

  return entry
}

/**
 * Tells whether something read back from storage is a complete, valid movement entry. Anything
 * else, such as a damaged row, is left out of the list instead of breaking it. A stored time is
 * not judged by the clock.
 */
export function isMovementEntry(value: unknown): value is MovementEntry {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  if (!('id' in value) || typeof value.id !== 'number') {
    return false
  }

  try {
    checkShape(value)
  } catch (error) {
    if (error instanceof InvalidMovementEntryError) {
      return false
    }
    throw error
  }

  return true
}
