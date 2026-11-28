import { describe, expect, it } from 'vitest'

import { formatDuration, timeAsleep } from '@/sleep/duration'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

describe('timeAsleep', () => {
  it('is the real time between going to bed and waking up', () => {
    expect(timeAsleep(1_000, 1_000 + 7 * HOUR)).toBe(7 * HOUR)
  })

  it('counts real elapsed time, so a night when the clocks change is not distorted', () => {
    expect(timeAsleep(0, 9 * HOUR)).toBe(9 * HOUR)
  })
})

describe('formatDuration', () => {
  it.each([
    [7 * HOUR + 30 * MINUTE, '7 h 30 min'],
    [8 * HOUR, '8 h'],
    [45 * MINUTE, '45 min'],
    [HOUR + MINUTE, '1 h 1 min'],
    [24 * HOUR, '24 h'],
    [0, '0 min'],
  ])('writes %i milliseconds as %s', (milliseconds, expected) => {
    expect(formatDuration(milliseconds)).toBe(expected)
  })

  it('rounds to the nearest minute', () => {
    expect(formatDuration(7 * HOUR + 29 * MINUTE + 31_000)).toBe('7 h 30 min')
    expect(formatDuration(7 * HOUR + 29 * MINUTE + 29_000)).toBe('7 h 29 min')
  })

  it('never shows a negative length', () => {
    expect(formatDuration(-5 * MINUTE)).toBe('0 min')
  })
})
