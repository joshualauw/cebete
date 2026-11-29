import { MAX_SLEEP_MS } from './types'

const BED_HOUR = 23

/**
 * Where the bed time starts when the form opens: 23:00 the evening before. If that is more than
 * a day ago (late in the evening), it is 23:00 today, so the form never opens with a time that
 * would be refused.
 */
export function defaultBedTime(now: number): number {
  const bed = new Date(now)

  bed.setDate(bed.getDate() - 1)
  bed.setHours(BED_HOUR, 0, 0, 0)

  if (now - bed.getTime() > MAX_SLEEP_MS) {
    bed.setDate(bed.getDate() + 1)
  }

  return bed.getTime()
}
