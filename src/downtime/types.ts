import type { ChipId } from '@/chips/types'

/** The fewest minutes an entry can hold. */
export const MIN_MINUTES = 1

/** The most minutes an entry can hold: twelve hours, far more than any one sitting. */
export const MAX_MINUTES = 720

/** What the user gives for a stretch of downtime: when, what, and for how long. */
export type NewDowntimeEntry = {
  /** When the user did it, in milliseconds since 1970. It cannot be in the future. */
  readonly doneAt: number
  /** The activity chosen from the activity chips. */
  readonly activity: ChipId
  /** A whole number of minutes, from MIN_MINUTES to MAX_MINUTES. */
  readonly minutes: number
  readonly note?: string
}

/** A saved downtime entry. */
export type DowntimeEntry = NewDowntimeEntry & {
  readonly id: number
}
