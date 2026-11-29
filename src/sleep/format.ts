const clockFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

/** The time of day of a moment, in the user's own language and time zone, for example "11:00 PM". */
export function formatClockTime(timestamp: number): string {
  return clockFormat.format(timestamp)
}
