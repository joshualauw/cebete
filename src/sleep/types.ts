/** The longest stretch one entry can cover. Anything longer is almost surely a mistaken date. */
export const MAX_SLEEP_MS = 24 * 60 * 60 * 1000

/** What the user gives for a night: when they went to bed, when they woke up, and a short note. */
export type NewSleepEntry = {
  /** When the user went to bed, in milliseconds since 1970. */
  readonly bedTime: number
  /** When the user woke up, in milliseconds since 1970. It is after the bed time and not in the future. */
  readonly wakeTime: number
  readonly note?: string
}

/** A saved sleep entry. A night belongs to the day of its wake-up time. */
export type SleepEntry = NewSleepEntry & {
  readonly id: number
}
