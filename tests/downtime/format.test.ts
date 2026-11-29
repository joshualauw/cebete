import { describe, expect, it } from 'vitest'

import { formatMinutes } from '@/downtime/format'

describe('formatMinutes', () => {
  it.each([
    [1, '1 min'],
    [45, '45 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [125, '2 h 5 min'],
    [720, '12 h'],
  ])('shows %i minutes as %s', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })
})
