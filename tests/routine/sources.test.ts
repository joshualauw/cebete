import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import { describeSource, sourceLabel } from '@/routine/sources'
import { resetChips } from '@tests/helpers/chips'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 6, 30).getTime()

beforeEach(async () => {
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

describe('sourceLabel', () => {
  it.each([
    ['sleep', 'Sleep'],
    ['movement', 'Movement'],
    ['downtime', 'Downtime'],
  ] as const)('names the %s tracker %s', (tracker, label) => {
    expect(sourceLabel(tracker)).toBe(label)
  })
})

describe('describeSource', () => {
  it('describes a sleep entry by the time asleep', async () => {
    const id = await db.sleepEntries.add({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE })

    expect(await describeSource({ tracker: 'sleep', id })).toBe('7 h 30 min')
  })

  it('describes a movement entry by its exercises', async () => {
    const id = await db.movementEntries.add({
      movedAt: WOKE,
      exercises: ['legDay', 'coreDay'],
    })

    expect(await describeSource({ tracker: 'movement', id })).toBe('Leg day and Core day')
  })

  it('describes a downtime entry by its activity and minutes', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })

    expect(await describeSource({ tracker: 'downtime', id })).toBe('Gaming, 45 min')
  })

  it('writes long downtime in hours', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'reading', minutes: 90 })

    expect(await describeSource({ tracker: 'downtime', id })).toBe('Reading, 1 h 30 min')
  })

  it.each(['sleep', 'movement', 'downtime'] as const)(
    'gives nothing for a %s entry that does not exist',
    async (tracker) => {
      expect(await describeSource({ tracker, id: 999 })).toBeUndefined()
    },
  )

  it('looks in the right tracker only: the same id in another tracker is not a match', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })

    expect(await describeSource({ tracker: 'sleep', id })).toBeUndefined()
    expect(await describeSource({ tracker: 'movement', id })).toBeUndefined()
  })

  it.each([
    ['sleep', () => db.table('sleepEntries').add({ bedTime: 5, wakeTime: 2 })],
    ['movement', () => db.table('movementEntries').add({ movedAt: 5, exercises: [] })],
    [
      'downtime',
      () => db.table('downtimeEntries').add({ doneAt: 5, activity: 'gaming', minutes: 0 }),
    ],
  ] as const)(
    'gives nothing for a damaged %s row, and does not delete it',
    async (tracker, add) => {
      const id = Number(await add())

      expect(await describeSource({ tracker, id })).toBeUndefined()
      expect(await db.table(`${tracker}Entries`).count()).toBe(1)
    },
  )
})

describe('describeSource: chips', () => {
  afterEach(async () => {
    await resetChips()
  })

  it('uses the current label of a renamed exercise', async () => {
    const id = await db.movementEntries.add({ movedAt: WOKE, exercises: ['legDay', 'coreDay'] })
    await db.chips.update('legDay', { label: 'Squat day' })

    expect(await describeSource({ tracker: 'movement', id })).toBe('Squat day and Core day')
  })

  it('uses the current label of a renamed activity', async () => {
    const id = await db.downtimeEntries.add({ doneAt: WOKE, activity: 'gaming', minutes: 45 })
    await db.chips.update('gaming', { label: 'Video games' })

    expect(await describeSource({ tracker: 'downtime', id })).toBe('Video games, 45 min')
  })

  it('still describes an entry whose chip was hidden', async () => {
    const id = await db.movementEntries.add({ movedAt: WOKE, exercises: ['sport'] })
    await db.chips.update('sport', { hidden: true })

    expect(await describeSource({ tracker: 'movement', id })).toBe('Sport')
  })
})
