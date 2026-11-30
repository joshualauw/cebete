import type { Chip } from './types'

/** The longest a chip's name can be. It keeps the pickers short enough for a phone. */
export const LABEL_MAX_LENGTH = 24

/** The most chips one list can hold, archived ones included. */
export const MAX_CHIPS_PER_LIST = 30

const SAVE_FAILED = 'Your change could not be saved right now. Please try again.'

export type InvalidChipField = 'label' | 'list' | 'chip'

/** Thrown when a change breaks a rule. Nothing is changed when this happens. */
export class InvalidChipError extends Error {
  readonly field: InvalidChipField

  constructor(field: InvalidChipField, message: string) {
    super(message)
    this.name = 'InvalidChipError'
    this.field = field
  }
}

/** Thrown when the chip a change is about is not there any more. */
export class ChipNotFoundError extends Error {
  constructor() {
    super('That chip is no longer there. Please look at the list again.')
    this.name = 'ChipNotFoundError'
  }
}

/**
 * Checks a chip's name against the rules and returns it trimmed. It must not be blank or too
 * long, and must differ, ignoring case, from the name of every other chip in the list, archived
 * ones included. `others` is the rest of the list, without the chip being renamed.
 */
export function checkLabel(input: unknown, others: readonly Chip[]): string {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new InvalidChipError('label', 'Type a name for the chip.')
  }

  const label = input.trim()

  if (label.length > LABEL_MAX_LENGTH) {
    throw new InvalidChipError(
      'label',
      `A name can be at most ${String(LABEL_MAX_LENGTH)} characters.`,
    )
  }

  const key = label.toLocaleLowerCase()

  if (others.some((other) => other.label.trim().toLocaleLowerCase() === key)) {
    throw new InvalidChipError('label', 'There is already a chip with that name.')
  }

  return label
}

/** The plain-words message of a refusal, or nothing for a failure the user cannot act on. */
export function explainChipError(error: unknown): string | undefined {
  return error instanceof InvalidChipError || error instanceof ChipNotFoundError
    ? error.message
    : undefined
}

/** What to tell the user when a change failed. Only an unexpected failure is logged. */
export function chipErrorMessage(error: unknown): string {
  const explained = explainChipError(error)

  if (explained !== undefined) {
    return explained
  }

  console.error('Chips could not be changed', error)

  return SAVE_FAILED
}
