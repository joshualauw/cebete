const MS_PER_MINUTE = 60_000
const MINUTES_PER_HOUR = 60

/** How long a sleep lasted, in milliseconds. It is real elapsed time, so a clock change does not alter it. */
export function timeAsleep(bedTime: number, wakeTime: number): number {
  return wakeTime - bedTime
}

/** A length of time to the nearest minute, for example "7 h 30 min", "8 h" or "45 min". */
export function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.max(0, Math.round(milliseconds / MS_PER_MINUTE))
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR)
  const minutes = totalMinutes % MINUTES_PER_HOUR

  if (hours === 0) {
    return `${String(minutes)} min`
  }

  return minutes === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(minutes)} min`
}
