import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NOTE_MAX_LENGTH } from '@/mood/types'
import { MAX_SLEEP_MS } from '@/sleep/types'
import {
  InvalidSleepEntryError,
  isSleepEntry,
  overlaps,
  validateSleepEntry,
} from '@/sleep/validation'

const HOUR = 60 * 60 * 1000
const NOW = 1_800_000_000_000

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function fieldOf(input: unknown): string | undefined {
  try {
    validateSleepEntry(input)
  } catch (error) {
    return error instanceof InvalidSleepEntryError ? error.field : 'other'
  }
  return undefined
}

describe('validateSleepEntry', () => {
  it('accepts a night and returns a clean copy', () => {
    const entry = validateSleepEntry({
      bedTime: NOW - 8 * HOUR,
      wakeTime: NOW - HOUR,
      note: ' woke twice ',
      extra: 'dropped',
    })

    expect(entry).toEqual({ bedTime: NOW - 8 * HOUR, wakeTime: NOW - HOUR, note: 'woke twice' })
  })

  it('leaves a blank note out', () => {
    expect(validateSleepEntry({ bedTime: 1, wakeTime: 2, note: '   ' })).toEqual({
      bedTime: 1,
      wakeTime: 2,
    })
  })

  it('accepts waking up at this very moment', () => {
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime: NOW })).toBeUndefined()
  })

  it('refuses a wake-up time in the future', () => {
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime: NOW + 1 })).toBe('wakeTime')
  })

  it('refuses a wake-up time that is not after the bed time', () => {
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime: NOW - 2 * HOUR })).toBe('wakeTime')
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime: NOW - HOUR })).toBe('wakeTime')
  })

  it('accepts exactly 24 hours and refuses anything longer', () => {
    expect(fieldOf({ bedTime: NOW - MAX_SLEEP_MS, wakeTime: NOW })).toBeUndefined()
    expect(fieldOf({ bedTime: NOW - MAX_SLEEP_MS - 1, wakeTime: NOW })).toBe('length')
  })

  it.each([
    ['text', 'night'],
    ['nothing', undefined],
  ])('refuses %s in place of an entry', (_label, input) => {
    expect(fieldOf(input)).toBe('entry')
  })

  it.each([undefined, 'yesterday', Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses %s as a bed time',
    (bedTime) => {
      expect(fieldOf({ bedTime, wakeTime: NOW })).toBe('bedTime')
    },
  )

  it.each([undefined, 'now', Number.NaN])('refuses %s as a wake-up time', (wakeTime) => {
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime })).toBe('wakeTime')
  })

  it('accepts a note of the longest length and refuses a longer one', () => {
    const times = { bedTime: NOW - HOUR, wakeTime: NOW }

    expect(fieldOf({ ...times, note: 'a'.repeat(NOTE_MAX_LENGTH) })).toBeUndefined()
    expect(fieldOf({ ...times, note: 'a'.repeat(NOTE_MAX_LENGTH + 1) })).toBe('note')
  })

  it('refuses a note that is not text', () => {
    expect(fieldOf({ bedTime: NOW - HOUR, wakeTime: NOW, note: 5 })).toBe('note')
  })

  it('explains a broken rule in plain words', () => {
    expect(() => validateSleepEntry({ bedTime: NOW, wakeTime: NOW + HOUR })).toThrow(
      'The wake-up time cannot be in the future.',
    )
  })
})

describe('isSleepEntry', () => {
  it('recognises a stored entry, with or without a note', () => {
    expect(isSleepEntry({ id: 1, bedTime: 1, wakeTime: 2 })).toBe(true)
    expect(isSleepEntry({ id: 1, bedTime: 1, wakeTime: 2, note: 'ok' })).toBe(true)
  })

  it('does not judge a stored entry by the clock, so a row is never dropped as "future"', () => {
    expect(isSleepEntry({ id: 1, bedTime: NOW + HOUR, wakeTime: NOW + 2 * HOUR })).toBe(true)
  })

  it.each([
    ['no id', { bedTime: 1, wakeTime: 2 }],
    ['a text id', { id: 'a', bedTime: 1, wakeTime: 2 }],
    ['no bed time', { id: 1, wakeTime: 2 }],
    ['a wake-up before bed', { id: 1, bedTime: 5, wakeTime: 2 }],
    ['more than 24 hours', { id: 1, bedTime: 0, wakeTime: MAX_SLEEP_MS + 1 }],
    ['a note that is not text', { id: 1, bedTime: 1, wakeTime: 2, note: 3 }],
    ['null', null],
    ['text', 'entry'],
  ])('does not recognise a row with %s', (_label, row) => {
    expect(isSleepEntry(row)).toBe(false)
  })
})

describe('overlaps', () => {
  const night = { bedTime: 10, wakeTime: 20 }

  it('is true when the sleeps share time', () => {
    expect(overlaps(night, { bedTime: 15, wakeTime: 25 })).toBe(true)
    expect(overlaps(night, { bedTime: 0, wakeTime: 11 })).toBe(true)
    expect(overlaps(night, { bedTime: 12, wakeTime: 14 })).toBe(true)
    expect(overlaps(night, { bedTime: 5, wakeTime: 30 })).toBe(true)
  })

  it('is false when one starts exactly when the other ends', () => {
    expect(overlaps(night, { bedTime: 20, wakeTime: 30 })).toBe(false)
    expect(overlaps(night, { bedTime: 0, wakeTime: 10 })).toBe(false)
  })

  it('is false when they are apart', () => {
    expect(overlaps(night, { bedTime: 30, wakeTime: 40 })).toBe(false)
  })
})
