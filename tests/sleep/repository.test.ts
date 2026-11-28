import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { SleepEntryNotFoundError } from '@/sleep/errors'
import {
  addSleepEntry,
  deleteSleepEntry,
  listSleepEntries,
  updateSleepEntry,
} from '@/sleep/repository'
import { InvalidSleepEntryError } from '@/sleep/validation'

const HOUR = 60 * 60 * 1000
const NOW = 1_800_000_000_000

// The report remembers what it last said, so every test starts from "nothing unreadable".
beforeEach(async () => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  await db.sleepEntries.clear()
  await listSleepEntries()
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** A sleep from `from` to `to` hours before now. */
function night(
  from: number,
  to: number,
  note?: string,
): { bedTime: number; wakeTime: number; note?: string } {
  const times = { bedTime: NOW - from * HOUR, wakeTime: NOW - to * HOUR }

  return note === undefined ? times : { ...times, note }
}

describe('addSleepEntry', () => {
  it('saves a night and returns it with an id', async () => {
    const saved = await addSleepEntry(night(9, 1, 'slept well'))

    expect(saved).toMatchObject({ ...night(9, 1), note: 'slept well' })
    expect(typeof saved.id).toBe('number')
    expect(await listSleepEntries()).toEqual([saved])
  })

  it('leaves a blank note out of the stored entry', async () => {
    await addSleepEntry({ ...night(9, 1), note: '   ' })

    const [stored] = await db.sleepEntries.toArray()

    expect(stored).toBeDefined()
    expect(stored && 'note' in stored).toBe(false)
  })

  it('saves nothing when a rule is broken', async () => {
    await expect(addSleepEntry(night(1, 9))).rejects.toBeInstanceOf(InvalidSleepEntryError)

    expect(await db.sleepEntries.count()).toBe(0)
  })

  it('refuses a night that overlaps one already saved, and says so in plain words', async () => {
    await addSleepEntry(night(10, 2))

    await expect(addSleepEntry(night(6, 1))).rejects.toThrow(
      'This overlaps another sleep entry. Change the times so they do not overlap.',
    )
    expect(await db.sleepEntries.count()).toBe(1)
  })

  it.each([
    ['inside', night(8, 4)],
    ['around', night(14, 0.5)],
    ['across its start', night(14, 8)],
    ['across its end', night(3, 0.5)],
  ])('refuses a night that overlaps one saved by sitting %s it', async (_label, other) => {
    await addSleepEntry(night(10, 2))

    await expect(addSleepEntry(other)).rejects.toMatchObject({ field: 'overlap' })
  })

  it('allows a night that starts exactly when another ends, or ends exactly when one starts', async () => {
    await addSleepEntry(night(10, 6))

    await addSleepEntry(night(6, 2))
    await addSleepEntry(night(16, 10))

    expect(await db.sleepEntries.count()).toBe(3)
  })

  it('allows a short nap between two nights', async () => {
    await addSleepEntry(night(20, 12))
    await addSleepEntry(night(4, 1))

    await addSleepEntry(night(8, 7))

    expect(await db.sleepEntries.count()).toBe(3)
  })

  it('does not let a damaged row stop a night from being saved', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await db.table('sleepEntries').add({ bedTime: 'late', wakeTime: NOW - HOUR })

    await addSleepEntry(night(9, 1))

    expect(await db.sleepEntries.count()).toBe(2)
  })
})

describe('listSleepEntries', () => {
  it('lists the newest wake-up first, whatever order they were saved in', async () => {
    const middle = await addSleepEntry(night(30, 22))
    const newest = await addSleepEntry(night(9, 1))
    const oldest = await addSleepEntry(night(54, 46))

    expect((await listSleepEntries()).map((entry) => entry.id)).toEqual([
      newest.id,
      middle.id,
      oldest.id,
    ])
  })

  it('is empty when nothing was saved', async () => {
    expect(await listSleepEntries()).toEqual([])
  })

  it('leaves out a damaged row without deleting it, and reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await addSleepEntry(night(9, 1))
    await db.table('sleepEntries').add({ bedTime: 5, wakeTime: 2 })

    expect(await listSleepEntries()).toHaveLength(1)
    await listSleepEntries()

    expect(await db.sleepEntries.count()).toBe(2)
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      '1 saved sleep entry could not be read and is not shown',
    )
  })

  it('uses the plural for several unreadable rows', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await db.table('sleepEntries').add({ bedTime: 5, wakeTime: 2 })
    await db.table('sleepEntries').add({ wakeTime: 2 })

    await listSleepEntries()

    expect(warn).toHaveBeenCalledExactlyOnceWith(
      '2 saved sleep entries could not be read and are not shown',
    )
  })
})

describe('updateSleepEntry', () => {
  it('replaces the entry and keeps its id', async () => {
    const saved = await addSleepEntry(night(9, 1, 'first'))

    const updated = await updateSleepEntry(saved.id, night(10, 2, 'changed'))

    expect(updated).toEqual({ id: saved.id, ...night(10, 2), note: 'changed' })
    expect(await listSleepEntries()).toEqual([updated])
  })

  it('removes a note that was cleared', async () => {
    const saved = await addSleepEntry(night(9, 1, 'first'))

    await updateSleepEntry(saved.id, { ...night(9, 1), note: '  ' })

    const [stored] = await db.sleepEntries.toArray()

    expect(stored && 'note' in stored).toBe(false)
  })

  it('moves the entry where its new wake-up time places it', async () => {
    const early = await addSleepEntry(night(30, 22))
    const late = await addSleepEntry(night(9, 1))

    await updateSleepEntry(early.id, night(70, 62))
    await updateSleepEntry(late.id, night(20, 12))

    expect((await listSleepEntries()).map((entry) => entry.id)).toEqual([late.id, early.id])
  })

  it('does not count the entry itself as an overlap, so times can be nudged', async () => {
    const saved = await addSleepEntry(night(9, 1))

    await expect(updateSleepEntry(saved.id, night(9.5, 1.5))).resolves.toMatchObject({
      id: saved.id,
    })
  })

  it('refuses a change that overlaps another entry, and keeps the old values', async () => {
    const earlier = await addSleepEntry(night(20, 12))
    await addSleepEntry(night(10, 2))

    await expect(updateSleepEntry(earlier.id, night(20, 8))).rejects.toMatchObject({
      field: 'overlap',
    })

    expect(await db.sleepEntries.get(earlier.id)).toEqual({ id: earlier.id, ...night(20, 12) })
  })

  it('refuses a change that breaks a rule, and keeps the old values', async () => {
    const saved = await addSleepEntry(night(9, 1))

    await expect(updateSleepEntry(saved.id, night(1, 9))).rejects.toBeInstanceOf(
      InvalidSleepEntryError,
    )

    expect(await db.sleepEntries.get(saved.id)).toEqual(saved)
  })

  it('never recreates an entry that was deleted meanwhile', async () => {
    const saved = await addSleepEntry(night(9, 1))
    await deleteSleepEntry(saved.id)

    await expect(updateSleepEntry(saved.id, night(9, 1))).rejects.toBeInstanceOf(
      SleepEntryNotFoundError,
    )

    expect(await db.sleepEntries.count()).toBe(0)
  })
})

describe('deleteSleepEntry', () => {
  it('removes only that entry', async () => {
    const keep = await addSleepEntry(night(30, 22))
    const remove = await addSleepEntry(night(9, 1))

    await deleteSleepEntry(remove.id)

    expect(await listSleepEntries()).toEqual([keep])
  })

  it('does nothing for an entry that is already gone', async () => {
    await expect(deleteSleepEntry(999)).resolves.toBeUndefined()
  })
})
