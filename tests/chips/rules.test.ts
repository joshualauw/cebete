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

const emotions = defaultChips()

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
    expect(checkLabel('  Yoga  ', emotions)).toBe('Yoga')
  })

  it.each([
    ['nothing', undefined],
    ['text that is not a name', 7],
    ['an empty name', ''],
    ['a name of only spaces', '    '],
  ])('refuses %s', (_label, input) => {
    expect(messageOf(() => checkLabel(input, emotions))).toBe('Type a name for the chip.')
  })

  it('accepts a name of exactly the longest length, and refuses one more', () => {
    expect(checkLabel('x'.repeat(LABEL_MAX_LENGTH), emotions)).toHaveLength(LABEL_MAX_LENGTH)
    expect(messageOf(() => checkLabel('x'.repeat(LABEL_MAX_LENGTH + 1), emotions))).toBe(
      `A name can be at most ${String(LABEL_MAX_LENGTH)} characters.`,
    )
  })

  it('measures the length after trimming', () => {
    expect(checkLabel(`  ${'x'.repeat(LABEL_MAX_LENGTH)}  `, emotions)).toHaveLength(
      LABEL_MAX_LENGTH,
    )
  })

  it.each(['Happy', 'happy', 'HAPPY', '  Happy  '])(
    'refuses %j, which is the name of another chip in another case or with spaces',
    (input) => {
      expect(messageOf(() => checkLabel(input, emotions))).toBe(
        'There is already a chip with that name.',
      )
    },
  )

  it('also counts the name of a hidden chip', () => {
    const chips: readonly Chip[] = [
      { id: 'a', list: 'emotion', label: 'Yoga', position: 0, hidden: true },
    ]

    expect(messageOf(() => checkLabel('yoga', chips))).toBe(
      'There is already a chip with that name.',
    )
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
