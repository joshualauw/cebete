import type { ChipId } from '@/chips/types'

/** The most exercises one entry can hold. It keeps the form short on a phone. */
export const MAX_EXERCISES = 3

/** What the user gives for a workout: when it happened, what they did, and a short note. */
export type NewMovementEntry = {
  /** When the user moved, in milliseconds since 1970. It cannot be in the future. */
  readonly movedAt: number
  /** One to MAX_EXERCISES exercise chips, none repeated, in the order they were chosen. */
  readonly exercises: readonly ChipId[]
  readonly note?: string
}

/** A saved movement entry. */
export type MovementEntry = NewMovementEntry & {
  readonly id: number
}
