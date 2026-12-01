import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { defaultChips } from '@/chips/defaults'
import { CebeteDb, DB_NAME } from '@/db/db'
import { isRemovedChip, removedTables, withoutMoodSource } from '@/db/removedRoutine'

const openedDatabases: CebeteDb[] = []

function testDbName(): string {
  return `${DB_NAME}-remove-routine-test-${crypto.randomUUID()}`
}

async function openTestDb(name: string): Promise<CebeteDb> {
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

const version10Stores = {
  moodEntries: '++id, createdAt',
  thoughtRecords: '++id, createdAt',
  copingItems: '++id',
  sleepEntries: '++id, wakeTime',
  movementEntries: '++id, movedAt',
  downtimeEntries: '++id, doneAt',
  chips: 'id, list',
}

/** A database as version 10 left it, with a bit of everything the Routine feature stored. */
async function createVersion10(name: string): Promise<void> {
  const old = new Dexie(name)

  old.version(10).stores(version10Stores)
  await old.open()
  await old.table('sleepEntries').add({ bedTime: 1, wakeTime: 2 })
  await old.table('movementEntries').add({ movedAt: 3, exercises: ['legDay'] })
  await old.table('downtimeEntries').add({ doneAt: 4, activity: 'gaming', minutes: 20 })
  await old
    .table('chips')
    .bulkAdd([
      { id: 'legDay', list: 'exercise', label: 'Leg day', position: 0, hidden: false },
      { id: 'gaming', list: 'activity', label: 'Gaming', position: 0, hidden: false },
      ...defaultChips(['emotion']),
    ])
  await old.table('moodEntries').bulkAdd([
    {
      emotions: [{ emotion: 'calm', intensity: 6 }],
      note: 'after a run',
      createdAt: 10,
      source: { tracker: 'movement', id: 1 },
    },
    { emotions: [{ emotion: 'sad', intensity: 3 }], createdAt: 20 },
  ])
  await old.table('thoughtRecords').add({
    emotions: [{ emotion: 'anxious', intensity: 7 }],
    thought: 'I will fail',
    belief: 8,
    createdAt: 30,
  })
  await old.table('copingItems').add({ type: 'do', text: 'Walk' })
  old.close()
}

describe('upgrading a database made by version 10, which still has the Routine feature', () => {
  it('drops the sleep, movement and downtime tables with their entries', async () => {
    const name = testDbName()
    await createVersion10(name)

    const upgraded = await openTestDb(name)

    expect(upgraded.tables.map((table) => table.name).sort()).toEqual([
      'chips',
      'copingItems',
      'moodEntries',
      'thoughtRecords',
    ])
  })

  it('deletes the exercise and activity chips and keeps every emotion chip', async () => {
    const name = testDbName()
    await createVersion10(name)

    const upgraded = await openTestDb(name)

    expect((await upgraded.chips.toArray()).map((chip) => chip.id).sort()).toEqual(
      defaultChips()
        .map((chip) => chip.id)
        .sort(),
    )
  })

  it('takes the link off a mood entry and keeps the rest of it', async () => {
    const name = testDbName()
    await createVersion10(name)

    const upgraded = await openTestDb(name)
    const entries = await upgraded.moodEntries.orderBy('createdAt').toArray()

    expect(entries).toEqual([
      { id: 1, emotions: [{ emotion: 'calm', intensity: 6 }], note: 'after a run', createdAt: 10 },
      { id: 2, emotions: [{ emotion: 'sad', intensity: 3 }], createdAt: 20 },
    ])
  })

  it('keeps the thought records and the coping items', async () => {
    const name = testDbName()
    await createVersion10(name)

    const upgraded = await openTestDb(name)

    expect(await upgraded.thoughtRecords.count()).toBe(1)
    expect(await upgraded.copingItems.count()).toBe(1)
  })

  it('changes nothing the second time the database is opened', async () => {
    const name = testDbName()
    await createVersion10(name)
    const first = await openTestDb(name)
    const before = await first.moodEntries.toArray()
    first.close()

    const reopened = await openTestDb(name)

    expect(await reopened.moodEntries.toArray()).toEqual(before)
    expect(await reopened.chips.count()).toBe(defaultChips().length)
  })

  it('opens a version 10 database that holds no routine data at all', async () => {
    const name = testDbName()
    const old = new Dexie(name)

    old.version(10).stores(version10Stores)
    await old.open()
    old.close()

    const upgraded = await openTestDb(name)

    expect(await upgraded.moodEntries.count()).toBe(0)
  })
})

describe('withoutMoodSource', () => {
  it('takes the source off, and leaves everything else', () => {
    expect(withoutMoodSource({ id: 1, createdAt: 5, source: { tracker: 'sleep', id: 2 } })).toEqual(
      {
        id: 1,
        createdAt: 5,
      },
    )
  })

  it.each([['text'], [7], [null], [undefined], [[1, 2]]])(
    'returns %j exactly as it is, and never throws',
    (value) => {
      expect(withoutMoodSource(value)).toBe(value)
    },
  )

  it('returns an entry that has no source as the same object', () => {
    const entry = { id: 1, createdAt: 5 }

    expect(withoutMoodSource(entry)).toBe(entry)
  })
})

describe('what the Routine feature left behind', () => {
  it('names the three tables that held routine entries', () => {
    expect(removedTables).toEqual(['sleepEntries', 'movementEntries', 'downtimeEntries'])
  })

  it('knows a chip of a removed list, and no other row', () => {
    expect(isRemovedChip({ id: 'a', list: 'exercise' })).toBe(true)
    expect(isRemovedChip({ id: 'a', list: 'activity' })).toBe(true)
    expect(isRemovedChip({ id: 'a', list: 'emotion' })).toBe(false)
    expect(isRemovedChip({ id: 'a' })).toBe(false)
    expect(isRemovedChip('text')).toBe(false)
    expect(isRemovedChip(null)).toBe(false)
  })
})
