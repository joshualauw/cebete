import { describe, expect, it } from 'vitest'

import { defaultBedTime } from '@/sleep/defaults'
import { MAX_SLEEP_MS } from '@/sleep/types'

describe('defaultBedTime', () => {
  it('is 23:00 the evening before, when the form is opened in the morning', () => {
    const morning = new Date(2026, 5, 10, 7, 30).getTime()

    expect(defaultBedTime(morning)).toBe(new Date(2026, 5, 9, 23, 0).getTime())
  })

  it('is still the evening before when the form is opened just after midnight', () => {
    const night = new Date(2026, 5, 10, 0, 30).getTime()

    expect(defaultBedTime(night)).toBe(new Date(2026, 5, 9, 23, 0).getTime())
  })

  it('is exactly a day before when opened at 23:00, which is the longest allowed', () => {
    const eleven = new Date(2026, 5, 10, 23, 0).getTime()

    expect(defaultBedTime(eleven)).toBe(new Date(2026, 5, 9, 23, 0).getTime())
  })

  it('is 23:00 today when opened later in the evening, so it is never over 24 hours back', () => {
    const late = new Date(2026, 5, 10, 23, 30).getTime()

    expect(defaultBedTime(late)).toBe(new Date(2026, 5, 10, 23, 0).getTime())
  })

  it('never gives a time the form would have to refuse, whatever the hour', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const minute of [0, 1, 30, 59]) {
        const now = new Date(2026, 5, 10, hour, minute).getTime()
        const bed = defaultBedTime(now)

        expect(bed).toBeLessThanOrEqual(now)
        expect(now - bed).toBeLessThanOrEqual(MAX_SLEEP_MS)
      }
    }
  })
})
