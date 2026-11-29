import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { InvalidDowntimeEntryError, validateDowntimeEntry } from '@/downtime/validation'
import { NOTE_MAX_LENGTH } from '@/mood/types'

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
    validateDowntimeEntry(input)
  } catch (error) {
    return error instanceof InvalidDowntimeEntryError ? error.field : 'other'
  }
  return undefined
}

describe('validateDowntimeEntry', () => {
  it('accepts an entry and returns a clean copy built from the checked fields', () => {
    const entry = validateDowntimeEntry({
      doneAt: NOW - HOUR,
      activity: 'reading',
      minutes: 45,
      note: ' a good chapter ',
      extra: 'dropped',
    })

    expect(entry).toEqual({
      doneAt: NOW - HOUR,
      activity: 'reading',
      minutes: 45,
      note: 'a good chapter',
    })
  })

  it('leaves a blank note out', () => {
    expect(
      validateDowntimeEntry({ doneAt: NOW, activity: 'gaming', minutes: 20, note: '  ' }),
    ).toEqual({ doneAt: NOW, activity: 'gaming', minutes: 20 })
  })

  it.each([
    ['nothing at all', undefined, 'entry'],
    ['no time', { activity: 'reading', minutes: 5 }, 'doneAt'],
    ['a time that is not a number', { doneAt: 'noon', activity: 'reading', minutes: 5 }, 'doneAt'],
    ['a time in the future', { doneAt: NOW + 1, activity: 'reading', minutes: 5 }, 'doneAt'],
    ['no activity', { doneAt: NOW, minutes: 5 }, 'activity'],
    ['an unknown activity', { doneAt: NOW, activity: 'yoga', minutes: 5 }, 'activity'],
    [
      'several activities',
      { doneAt: NOW, activity: ['reading', 'gaming'], minutes: 5 },
      'activity',
    ],
    ['no minutes', { doneAt: NOW, activity: 'reading' }, 'minutes'],
    ['zero minutes', { doneAt: NOW, activity: 'reading', minutes: 0 }, 'minutes'],
    ['negative minutes', { doneAt: NOW, activity: 'reading', minutes: -5 }, 'minutes'],
    ['721 minutes', { doneAt: NOW, activity: 'reading', minutes: 721 }, 'minutes'],
    ['a fraction of a minute', { doneAt: NOW, activity: 'reading', minutes: 1.5 }, 'minutes'],
    ['minutes as text', { doneAt: NOW, activity: 'reading', minutes: '30' }, 'minutes'],
    [
      'minutes that are not finite',
      { doneAt: NOW, activity: 'reading', minutes: Infinity },
      'minutes',
    ],
    [
      'a note that is too long',
      { doneAt: NOW, activity: 'reading', minutes: 5, note: 'x'.repeat(NOTE_MAX_LENGTH + 1) },
      'note',
    ],
    ['a note that is not text', { doneAt: NOW, activity: 'reading', minutes: 5, note: 4 }, 'note'],
  ])('refuses %s', (_label, input, field) => {
    expect(fieldOf(input)).toBe(field)
  })

  it.each([1, 720])('accepts %i minutes, the edge of the range', (minutes) => {
    expect(fieldOf({ doneAt: NOW, activity: 'writing', minutes })).toBeUndefined()
  })

  it('accepts a note of exactly the longest length', () => {
    expect(
      fieldOf({
        doneAt: NOW,
        activity: 'meditation',
        minutes: 10,
        note: 'x'.repeat(NOTE_MAX_LENGTH),
      }),
    ).toBeUndefined()
  })
})
