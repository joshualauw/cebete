import { describe, expect, it, vi } from 'vitest'

import { defaultChips } from '@/chips/defaults'
import {
  checkLabel,
  chipErrorMessage,
  InvalidChipError,
  LABEL_MAX_LENGTH,
  MAX_CHIPS_PER_LIST,
} from '@/chips/rules'
import type { Chip } from '@/chips/types'

const exercises = defaultChips().filter((chip) => chip.list === 'exercise')

function messageOf(action: () => unknown): string {
  try {
    action()
  } catch (error) {
    if (error instanceof InvalidChipError) {
      return error.message
    }
    throw error
  }

  return ''
}

describe('checkLabel', () => {
  it('gives back the name trimmed', () => {
    expect(checkLabel('  Yoga  ', exercises)).toBe('Yoga')
  })

  it.each([
    ['nothing', undefined],
    ['text that is not a name', 7],
    ['an empty name', ''],
    ['a name of only spaces', '    '],
  ])('refuses %s', (_label, input) => {
    expect(messageOf(() => checkLabel(input, exercises))).toBe('Type a name for the chip.')
  })

  it('accepts a name of exactly the longest length, and refuses one more', () => {
    expect(checkLabel('x'.repeat(LABEL_MAX_LENGTH), exercises)).toHaveLength(LABEL_MAX_LENGTH)
    expect(messageOf(() => checkLabel('x'.repeat(LABEL_MAX_LENGTH + 1), exercises))).toBe(
      `A name can be at most ${String(LABEL_MAX_LENGTH)} characters.`,
    )
  })

  it('measures the length after trimming', () => {
    expect(checkLabel(`  ${'x'.repeat(LABEL_MAX_LENGTH)}  `, exercises)).toHaveLength(
      LABEL_MAX_LENGTH,
    )
  })

  it.each(['Leg day', 'leg day', 'LEG DAY', '  Leg Day  '])(
    'refuses %j, which is the name of another chip in another case or with spaces',
    (input) => {
      expect(messageOf(() => checkLabel(input, exercises))).toBe(
        'There is already a chip with that name.',
      )
    },
  )

  it('also counts the name of a hidden chip', () => {
    const chips: readonly Chip[] = [
      { id: 'a', list: 'exercise', label: 'Yoga', position: 0, hidden: true },
    ]

    expect(messageOf(() => checkLabel('yoga', chips))).toBe(
      'There is already a chip with that name.',
    )
  })

  it('allows a name that only another list uses, since each list is checked on its own', () => {
    expect(checkLabel('Reading', exercises)).toBe('Reading')
  })
})

describe('the limits', () => {
  it('allows 30 chips to a list and names are 24 characters at most', () => {
    expect(MAX_CHIPS_PER_LIST).toBe(30)
    expect(LABEL_MAX_LENGTH).toBe(24)
  })
})

describe('chipErrorMessage', () => {
  it('gives a refusal in its own plain words', () => {
    expect(chipErrorMessage(new InvalidChipError('label', 'Too long.'))).toBe('Too long.')
  })

  it('tells a failure the user cannot fix to try again, without showing the technical error', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const message = chipErrorMessage(new Error('QuotaExceededError'))

    expect(message).toBe('Your change could not be saved right now. Please try again.')
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})
