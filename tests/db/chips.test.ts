import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { defaultChips } from '@/chips/defaults'
import { CebeteDb, DB_NAME } from '@/db/db'

const openedDatabases: CebeteDb[] = []

function testDbName(): string {
  return `${DB_NAME}-chips-test-${crypto.randomUUID()}`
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

/** A database as version 7 left it: it has movement entries but no downtime and no chips. */
async function createVersion7(name: string): Promise<void> {
  const old = new Dexie(name)
  const stores = {
    moodEntries: '++id, createdAt',
    thoughtRecords: '++id, createdAt',
    copingItems: '++id',
    sleepEntries: '++id, wakeTime',
    movementEntries: '++id, movedAt',
  }

  old.version(1).stores({})
  old.version(2).stores({ moodEntries: '++id, createdAt' })
  old.version(3).stores({ moodEntries: '++id, createdAt' })
  old.version(4).stores({ moodEntries: '++id, createdAt', thoughtRecords: '++id, createdAt' })
  old.version(5).stores({
    moodEntries: '++id, createdAt',
    thoughtRecords: '++id, createdAt',
    copingItems: '++id',
  })
  old.version(6).stores({
    moodEntries: '++id, createdAt',
    thoughtRecords: '++id, createdAt',
    copingItems: '++id',
    sleepEntries: '++id, wakeTime',
  })
  old.version(7).stores(stores)
  await old.open()
  await old.table('movementEntries').add({ movedAt: 10, exercises: ['legDay', 'jogging'] })
  old.close()
}

/** A database as version 8 left it: it has movement and downtime entries but no chips. */
async function createVersion8(name: string): Promise<void> {
  await createVersion7(name)

  const old = new Dexie(name)
  const stores = {
    moodEntries: '++id, createdAt',
    thoughtRecords: '++id, createdAt',
    copingItems: '++id',
    sleepEntries: '++id, wakeTime',
    movementEntries: '++id, movedAt',
    downtimeEntries: '++id, doneAt',
  }

  old.version(8).stores(stores)
  await old.open()
  await old.table('downtimeEntries').add({ doneAt: 20, activity: 'gaming', minutes: 45 })
  old.close()
}

describe('a brand-new database', () => {
  it('holds the default emotion chips, in their order, and no other list', async () => {
    const testDb = await openTestDb()

    const emotions = await testDb.chips.where('list').equals('emotion').sortBy('position')

    expect(emotions.map((chip) => chip.label)).toEqual(defaultChips().map((chip) => chip.label))
    expect(await testDb.chips.count()).toBe(12)
    expect((await testDb.chips.toArray()).every((chip) => !chip.hidden)).toBe(true)
  })

  it('gives the default chips the ids that entries have always stored', async () => {
    const testDb = await openTestDb()

    expect((await testDb.chips.toArray()).map((chip) => chip.id).sort()).toEqual(
      defaultChips()
        .map((chip) => chip.id)
        .sort(),
    )
    expect(await testDb.chips.get('calm')).toMatchObject({ list: 'emotion', label: 'Calm' })
  })

  it('has no table for the routine entries', async () => {
    const testDb = await openTestDb()

    expect(testDb.tables.map((table) => table.name).sort()).toEqual([
      'chips',
      'copingItems',
      'moodEntries',
      'thoughtRecords',
    ])
  })
})

describe('upgrading a database that has no chips', () => {
  it.each([
    ['7', createVersion7],
    ['8', createVersion8],
  ])(
    'gives a version %s database the emotion chips only, and drops its routine entries',
    async (_v, create) => {
      const name = testDbName()
      await create(name)

      const upgraded = await openTestDb(name)

      expect(await upgraded.chips.count()).toBe(defaultChips().length)
      expect(await upgraded.chips.get('legDay')).toBeUndefined()
      expect(await upgraded.chips.get('gaming')).toBeUndefined()
      expect(upgraded.tables.map((table) => table.name)).not.toContain('movementEntries')
    },
  )
})

describe('seeding only once', () => {
  it('does not add the defaults again when the database is reopened', async () => {
    const first = await openTestDb()
    first.close()

    const reopened = await openTestDb(first.name)

    expect(await reopened.chips.count()).toBe(defaultChips().length)
  })

  it('keeps a renamed chip and an archived chip after reopening, and never brings the defaults back', async () => {
    const first = await openTestDb()
    await first.chips.update('calm', { label: 'Settled' })
    await first.chips.update('sad', { hidden: true })
    await first.chips.delete('lonely')
    first.close()

    const reopened = await openTestDb(first.name)

    expect(await reopened.chips.get('calm')).toMatchObject({ label: 'Settled' })
    expect(await reopened.chips.get('sad')).toMatchObject({ hidden: true })
    expect(await reopened.chips.get('lonely')).toBeUndefined()
    expect(await reopened.chips.count()).toBe(defaultChips().length - 1)
  })

  it('does not reseed an upgraded database when it is opened a second time', async () => {
    const name = testDbName()
    await createVersion8(name)
    const upgraded = await openTestDb(name)
    await upgraded.chips.update('calm', { label: 'Settled' })
    upgraded.close()

    const reopened = await openTestDb(name)

    expect(await reopened.chips.get('calm')).toMatchObject({ label: 'Settled' })
    expect(await reopened.chips.count()).toBe(defaultChips().length)
  })
})
