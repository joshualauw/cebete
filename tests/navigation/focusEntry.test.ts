import { describe, expect, it } from 'vitest'

import { entryToFocus, focusEntryRequest } from '@/navigation/focusEntry'
import { openFormRequest } from '@/navigation/openForm'

describe('the land-on-an-entry request', () => {
  it('is read back as the id it names', () => {
    expect(entryToFocus(focusEntryRequest(7))).toBe(7)
    expect(entryToFocus({ focusEntry: 12 })).toBe(12)
    expect(entryToFocus({ focusEntry: 0 })).toBe(0)
  })

  it('is still understood next to the open-the-form note', () => {
    expect(entryToFocus({ ...openFormRequest, focusEntry: 4 })).toBe(4)
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a string', 'focusEntry'],
    ['a number', 3],
    ['an empty object', {}],
    ['another note', { openForm: true }],
    ['an id that is text', { focusEntry: '4' }],
    ['an id that is a fraction', { focusEntry: 1.5 }],
    ['an id that is negative', { focusEntry: -2 }],
    ['an id that is not a number', { focusEntry: Number.NaN }],
    ['an id that is not finite', { focusEntry: Infinity }],
    ['an id that is missing', { focusEntry: undefined }],
    ['an id that is null', { focusEntry: null }],
  ])('is not asked for by %s', (_label, state) => {
    expect(entryToFocus(state)).toBeUndefined()
  })
})
