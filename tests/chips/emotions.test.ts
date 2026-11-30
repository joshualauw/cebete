import { describe, expect, it } from 'vitest'

import { chipLabel } from '@/chips/choices'
import { defaultChips } from '@/chips/defaults'
import { chipLists } from '@/chips/types'
import { isChip } from '@/chips/validation'

const emotions = defaultChips(['emotion'])

describe('the default emotion chips', () => {
  it('are the twelve emotions, in the order the mood form has always offered them', () => {
    expect(emotions.map((chip) => chip.id)).toEqual([
      'calm',
      'happy',
      'grateful',
      'hopeful',
      'content',
      'tired',
      'sad',
      'anxious',
      'stressed',
      'angry',
      'lonely',
      'overwhelmed',
    ])
  })

  it('use the names that entries have always stored as their ids, so no entry needs rewriting', () => {
    for (const chip of emotions) {
      expect(chip.id).toBe(chip.label.toLowerCase())
    }
  })

  it('give each emotion a label that starts with a capital letter', () => {
    for (const chip of emotions) {
      expect(chip.label).toMatch(/^[A-Z][a-z]+$/)
    }
  })

  it('belong to the emotion list, in positions 0 to 11, all active and all well formed', () => {
    expect(emotions.map((chip) => chip.position)).toEqual(Array.from({ length: 12 }, (_u, i) => i))
    expect(emotions.every((chip) => chip.list === 'emotion' && !chip.hidden && isChip(chip))).toBe(
      true,
    )
  })

  it('mix pleasant and unpleasant emotions', () => {
    const ids = emotions.map((chip) => chip.id)

    expect(ids).toEqual(expect.arrayContaining(['calm', 'happy', 'sad', 'anxious']))
  })

  it('show as their capitalised names', () => {
    expect(chipLabel(emotions, 'calm')).toBe('Calm')
    expect(chipLabel(emotions, 'overwhelmed')).toBe('Overwhelmed')
  })
})

describe('the defaults of every list', () => {
  it('have an emotion list next to the exercise and activity lists', () => {
    expect(chipLists).toEqual(['exercise', 'activity', 'emotion'])
  })

  it('never reuse an id, whatever the list, since a chip is found by its id alone', () => {
    const ids = defaultChips().map((chip) => chip.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(21)
  })

  it('can be asked for one list at a time', () => {
    expect(defaultChips(['exercise']).map((chip) => chip.list)).toEqual(Array(5).fill('exercise'))
    expect(defaultChips([])).toEqual([])
  })
})
