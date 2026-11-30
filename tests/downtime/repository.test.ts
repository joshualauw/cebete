import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { DowntimeEntryNotFoundError } from '@/downtime/errors'
import {
  addDowntimeEntry,
  deleteDowntimeEntry,
  listDowntimeEntries,
  updateDowntimeEntry,
} from '@/downtime/repository'
import { InvalidDowntimeEntryError } from '@/downtime/validation'

const HOUR = 60 * 60 * 1000
const NOW = 1_800_000_000_000

// The report remembers what it last said, so every test starts from "nothing unreadable".
beforeEach(async () => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  await db.downtimeEntries.clear()
  await listDowntimeEntries()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('addDowntimeEntry', () => {
  it('saves an entry and returns it with an id', async () => {
    const saved = await addDowntimeEntry({
      doneAt: NOW - HOUR,
      activity: 'reading',
      minutes: 40,
      note: 'a long chapter',
    })

    expect(saved).toMatchObject({
      doneAt: NOW - HOUR,
      activity: 'reading',
      minutes: 40,
      note: 'a long chapter',
    })
    expect(await listDowntimeEntries()).toEqual([saved])
  })

  it('saves nothing when a rule is broken', async () => {
    await expect(
      addDowntimeEntry({ doneAt: NOW, activity: 'reading', minutes: 0 }),
    ).rejects.toBeInstanceOf(InvalidDowntimeEntryError)

    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('lets two entries share a time', async () => {
    await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 10 })
    await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'gaming', minutes: 20 })

    expect(await db.downtimeEntries.count()).toBe(2)
  })
})

describe('listDowntimeEntries', () => {
  it('lists the newest entry first', async () => {
    const older = await addDowntimeEntry({
      doneAt: NOW - 5 * HOUR,
      activity: 'gaming',
      minutes: 60,
    })
    const newer = await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'writing', minutes: 25 })

    expect(await listDowntimeEntries()).toEqual([newer, older])
  })

  it('leaves a damaged row out without deleting it, and reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const good = await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 15 })

    await db.table('downtimeEntries').add({ doneAt: NOW, activity: 'reading', minutes: 0 })

    expect(await listDowntimeEntries()).toEqual([good])
    expect(await listDowntimeEntries()).toEqual([good])
    expect(await db.downtimeEntries.count()).toBe(2)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('updateDowntimeEntry', () => {
  it('keeps the id, replaces the values and drops a cleared note', async () => {
    const saved = await addDowntimeEntry({
      doneAt: NOW - 2 * HOUR,
      activity: 'gaming',
      minutes: 30,
      note: 'a boss fight',
    })

    const updated = await updateDowntimeEntry(saved.id, {
      doneAt: NOW - HOUR,
      activity: 'meditation',
      minutes: 15,
      note: ' ',
    })

    expect(updated).toEqual({
      id: saved.id,
      doneAt: NOW - HOUR,
      activity: 'meditation',
      minutes: 15,
    })
    expect(await db.downtimeEntries.toArray()).toEqual([updated])
  })

  it('refuses an entry that is gone and does not bring it back', async () => {
    const saved = await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 20 })
    await deleteDowntimeEntry(saved.id)

    await expect(
      updateDowntimeEntry(saved.id, { doneAt: NOW - HOUR, activity: 'reading', minutes: 20 }),
    ).rejects.toBeInstanceOf(DowntimeEntryNotFoundError)

    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('keeps the old entry when the edit breaks a rule', async () => {
    const saved = await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 20 })

    await expect(
      updateDowntimeEntry(saved.id, { doneAt: NOW + HOUR, activity: 'reading', minutes: 20 }),
    ).rejects.toBeInstanceOf(InvalidDowntimeEntryError)

    expect(await db.downtimeEntries.toArray()).toEqual([saved])
  })
})

describe('deleteDowntimeEntry', () => {
  it('removes the entry, and deleting it again does nothing', async () => {
    const saved = await addDowntimeEntry({ doneAt: NOW - HOUR, activity: 'reading', minutes: 20 })

    await deleteDowntimeEntry(saved.id)
    await deleteDowntimeEntry(saved.id)

    expect(await listDowntimeEntries()).toEqual([])
  })
})
