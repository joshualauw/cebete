import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NOTE_MAX_LENGTH } from '@/mood/types'
import { InvalidMovementEntryError, validateMovementEntry } from '@/movement/validation'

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
    validateMovementEntry(input)
  } catch (error) {
    return error instanceof InvalidMovementEntryError ? error.field : 'other'
  }
  return undefined
}

describe('validateMovementEntry', () => {
  it('accepts a workout and returns a clean copy built from the checked fields', () => {
    const entry = validateMovementEntry({
      movedAt: NOW - HOUR,
      exercises: ['legDay', 'coreDay'],
      note: ' heavy squats ',
      extra: 'dropped',
    })

    expect(entry).toEqual({
      movedAt: NOW - HOUR,
      exercises: ['legDay', 'coreDay'],
      note: 'heavy squats',
    })
  })

  it('leaves a blank note out', () => {
    expect(validateMovementEntry({ movedAt: NOW, exercises: ['sport'], note: '  ' })).toEqual({
      movedAt: NOW,
      exercises: ['sport'],
    })
  })

  it.each([
    ['nothing at all', undefined, 'entry'],
    ['no time', { exercises: ['sport'] }, 'movedAt'],
    ['a time that is not a number', { movedAt: 'noon', exercises: ['sport'] }, 'movedAt'],
    ['a time in the future', { movedAt: NOW + 1, exercises: ['sport'] }, 'movedAt'],
    ['no exercises field', { movedAt: NOW }, 'exercises'],
    ['an empty list of exercises', { movedAt: NOW, exercises: [] }, 'exercises'],
    [
      'four exercises',
      { movedAt: NOW, exercises: ['fullBody', 'legDay', 'coreDay', 'jogging'] },
      'exercises',
    ],
    ['a blank exercise', { movedAt: NOW, exercises: ['  '] }, 'exercises'],
    ['an exercise that is not text', { movedAt: NOW, exercises: [3] }, 'exercises'],
    ['a repeated exercise', { movedAt: NOW, exercises: ['sport', 'sport'] }, 'exercises'],
    [
      'a note that is too long',
      { movedAt: NOW, exercises: ['sport'], note: 'x'.repeat(NOTE_MAX_LENGTH + 1) },
      'note',
    ],
    ['a note that is not text', { movedAt: NOW, exercises: ['sport'], note: 4 }, 'note'],
  ])('refuses %s', (_label, input, field) => {
    expect(fieldOf(input)).toBe(field)
  })

  it('accepts a note of exactly the longest length and three exercises', () => {
    expect(
      fieldOf({
        movedAt: NOW,
        exercises: ['fullBody', 'legDay', 'coreDay'],
        note: 'x'.repeat(NOTE_MAX_LENGTH),
      }),
    ).toBeUndefined()
  })
})
