import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { defaultChips } from '@/chips/defaults'
import { CebeteDb, DB_NAME } from '@/db/db'

const openedDatabases: CebeteDb[] = []

function testDbName(): string {
  return `${DB_NAME}-emotion-chips-test-${crypto.randomUUID()}`
}

async function openTestDb(name: string = testDbName()): Promise<CebeteDb> {
  const testDb = new CebeteDb(name)
  openedDatabases.push(testDb)
  await testDb.open()
  return testDb
}

afterEach(async () => {
  for (const testDb of openedDatabases.splice(0)) {
    testDb.close()
    await Dexie.delete(testDb.name)
  }
})

const allTables = {
  moodEntries: '++id, createdAt',
  thoughtRecords: '++id, createdAt',
  copingItems: '++id',
  sleepEntries: '++id, wakeTime',
  movementEntries: '++id, movedAt',
  downtimeEntries: '++id, doneAt',
}

/** A database as version 8 left it: every table but the chips, with a mood entry and a record. */
async function createVersion8(name: string): Promise<void> {
  const old = new Dexie(name)

  old.version(8).stores(allTables)
  await old.open()
  await old
    .table('moodEntries')
    .add({ emotions: [{ emotion: 'calm', intensity: 4 }], createdAt: 1 })
  old.close()
}

/** A database as version 9 left it: chips for exercises and activities, some changed by the user. */
async function createVersion9(name: string): Promise<void> {
  await createVersion8(name)

  const old = new Dexie(name)

  old.version(9).stores({ ...allTables, chips: 'id, list' })
  await old.open()
  await old.table('chips').bulkAdd(
    defaultChips(['exercise', 'activity']).map((chip) => {
      if (chip.id === 'legDay') {
        return { ...chip, label: 'Squat day' }
      }

      return chip.id === 'sport' ? { ...chip, hidden: true } : chip
    }),
  )
  await old.table('thoughtRecords').add({
    emotions: [{ emotion: 'anxious', intensity: 7 }],
    thought: 'I will fail',
    belief: 8,
    createdAt: 2,
    challenge: {
      balanced: 'I can cope',
      belief: 3,
      emotions: [{ emotion: 'anxious', intensity: 3 }],
    },
  })
  old.close()
}

const emotionDefaults = defaultChips(['emotion'])

describe('upgrading a database made by version 9, which has no emotion chips', () => {
  it('adds the twelve default emotions, in their order, all active', async () => {
    const name = testDbName()
    await createVersion9(name)

    const upgraded = await openTestDb(name)
    const emotions = await upgraded.chips.where('list').equals('emotion').sortBy('position')

    expect(emotions.map((chip) => chip.id)).toEqual(emotionDefaults.map((chip) => chip.id))
    expect(emotions.map((chip) => chip.label)).toEqual(emotionDefaults.map((chip) => chip.label))
    expect(emotions.every((chip) => !chip.hidden)).toBe(true)
    expect(await upgraded.chips.count()).toBe(defaultChips().length)
  })

  it('leaves the exercise and activity chips exactly as the user had them', async () => {
    const name = testDbName()
    await createVersion9(name)

    const upgraded = await openTestDb(name)

    expect(await upgraded.chips.get('legDay')).toMatchObject({ label: 'Squat day', hidden: false })
    expect(await upgraded.chips.get('sport')).toMatchObject({ label: 'Sport', hidden: true })
    expect(await upgraded.chips.get('reading')).toMatchObject({ label: 'Reading', hidden: false })
  })

  it('keeps mood entries and thought records exactly as they were, since their ids are the names they hold', async () => {
    const name = testDbName()
    await createVersion9(name)

    const upgraded = await openTestDb(name)
    const [mood] = await upgraded.moodEntries.toArray()
    const [record] = await upgraded.thoughtRecords.toArray()

    expect(mood).toEqual({ id: 1, emotions: [{ emotion: 'calm', intensity: 4 }], createdAt: 1 })
    expect(record).toMatchObject({
      emotions: [{ emotion: 'anxious', intensity: 7 }],
      challenge: { emotions: [{ emotion: 'anxious', intensity: 3 }] },
    })
    expect(await upgraded.chips.get('calm')).toMatchObject({ list: 'emotion', label: 'Calm' })
    expect(await upgraded.chips.get('anxious')).toMatchObject({ list: 'emotion', label: 'Anxious' })
  })

  it('changes nothing the second time it is opened, and keeps what the user then does to an emotion', async () => {
    const name = testDbName()
    await createVersion9(name)
    const first = await openTestDb(name)
    await first.chips.update('sad', { label: 'Blue', hidden: true })
    await first.chips.delete('tired')
    first.close()

    const reopened = await openTestDb(name)

    expect(await reopened.chips.get('sad')).toMatchObject({ label: 'Blue', hidden: true })
    expect(await reopened.chips.get('tired')).toBeUndefined()
    expect(await reopened.chips.count()).toBe(defaultChips().length - 1)
  })

  it('also reaches a version 8 database, which gets every list in one step', async () => {
    const name = testDbName()
    await createVersion8(name)

    const upgraded = await openTestDb(name)

    expect(await upgraded.chips.where('list').equals('emotion').count()).toBe(12)
    expect(await upgraded.chips.where('list').equals('exercise').count()).toBe(5)
    expect(await upgraded.chips.where('list').equals('activity').count()).toBe(4)
  })
})

describe('a brand-new database', () => {
  it('holds the emotion chips as well, so every list starts with its defaults', async () => {
    const testDb = await openTestDb()
    const emotions = await testDb.chips.where('list').equals('emotion').sortBy('position')

    expect(emotions.map((chip) => chip.id)).toEqual(emotionDefaults.map((chip) => chip.id))
  })
})
