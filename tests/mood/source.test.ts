import { describe, expect, it } from 'vitest'

import { parseMoodSource, sourceTrackers } from '@/mood/source'

describe('parseMoodSource', () => {
  it.each(sourceTrackers)('accepts a %s source with a whole-number id', (tracker) => {
    expect(parseMoodSource({ tracker, id: 7 })).toEqual({ tracker, id: 7 })
  })

  it('returns a clean copy built from the checked fields only', () => {
    expect(parseMoodSource({ tracker: 'sleep', id: 3, extra: 'dropped' })).toEqual({
      tracker: 'sleep',
      id: 3,
    })
  })

  it.each([
    ['nothing at all', undefined],
    ['null', null],
    ['text', 'sleep'],
    ['a number', 4],
    ['a list', ['sleep', 1]],
    ['no tracker', { id: 1 }],
    ['no id', { tracker: 'sleep' }],
    ['an unknown tracker', { tracker: 'mood', id: 1 }],
    ['a tracker that is not text', { tracker: 3, id: 1 }],
    ['an id that is a fraction', { tracker: 'sleep', id: 1.5 }],
    ['an id that is text', { tracker: 'sleep', id: '1' }],
    ['an id that is not a number', { tracker: 'sleep', id: Number.NaN }],
  ])('ignores %s', (_label, value) => {
    expect(parseMoodSource(value)).toBeUndefined()
  })
})
