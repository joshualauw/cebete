import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { MovementEntryNotFoundError } from '@/movement/errors'
import {
  addMovementEntry,
  deleteMovementEntry,
  listMovementEntries,
  updateMovementEntry,
} from '@/movement/repository'
import { InvalidMovementEntryError } from '@/movement/validation'

const HOUR = 60 * 60 * 1000
const NOW = 1_800_000_000_000

// The report remembers what it last said, so every test starts from "nothing unreadable".
beforeEach(async () => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  await db.movementEntries.clear()
  await listMovementEntries()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('addMovementEntry', () => {
  it('saves a workout and returns it with an id', async () => {
    const saved = await addMovementEntry({
      movedAt: NOW - HOUR,
      exercises: ['jogging'],
      note: 'easy pace',
    })

    expect(saved).toMatchObject({ movedAt: NOW - HOUR, exercises: ['jogging'], note: 'easy pace' })
    expect(await listMovementEntries()).toEqual([saved])
  })

  it('saves nothing when a rule is broken', async () => {
    await expect(addMovementEntry({ movedAt: NOW, exercises: [] })).rejects.toBeInstanceOf(
      InvalidMovementEntryError,
    )

    expect(await db.movementEntries.count()).toBe(0)
  })
})

describe('listMovementEntries', () => {
  it('lists the newest workout first', async () => {
    const older = await addMovementEntry({ movedAt: NOW - 5 * HOUR, exercises: ['sport'] })
    const newer = await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['coreDay'] })

    expect(await listMovementEntries()).toEqual([newer, older])
  })

  it('leaves a damaged row out without deleting it, and reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const good = await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })

    await db.table('movementEntries').add({ movedAt: NOW, exercises: ['yoga'] })

    expect(await listMovementEntries()).toEqual([good])
    expect(await listMovementEntries()).toEqual([good])
    expect(await db.movementEntries.count()).toBe(2)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('updateMovementEntry', () => {
  it('keeps the id, replaces the values and drops a cleared note', async () => {
    const saved = await addMovementEntry({
      movedAt: NOW - 2 * HOUR,
      exercises: ['sport'],
      note: 'match',
    })

    const updated = await updateMovementEntry(saved.id, {
      movedAt: NOW - HOUR,
      exercises: ['legDay', 'coreDay'],
      note: ' ',
    })

    expect(updated).toEqual({ id: saved.id, movedAt: NOW - HOUR, exercises: ['legDay', 'coreDay'] })
    expect(await db.movementEntries.toArray()).toEqual([updated])
  })

  it('refuses an entry that is gone and does not bring it back', async () => {
    const saved = await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })
    await deleteMovementEntry(saved.id)

    await expect(
      updateMovementEntry(saved.id, { movedAt: NOW - HOUR, exercises: ['sport'] }),
    ).rejects.toBeInstanceOf(MovementEntryNotFoundError)

    expect(await db.movementEntries.count()).toBe(0)
  })

  it('keeps the old entry when the edit breaks a rule', async () => {
    const saved = await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })

    await expect(
      updateMovementEntry(saved.id, { movedAt: NOW + HOUR, exercises: ['sport'] }),
    ).rejects.toBeInstanceOf(InvalidMovementEntryError)

    expect(await db.movementEntries.toArray()).toEqual([saved])
  })
})

describe('deleteMovementEntry', () => {
  it('removes the entry, and deleting it again does nothing', async () => {
    const saved = await addMovementEntry({ movedAt: NOW - HOUR, exercises: ['sport'] })

    await deleteMovementEntry(saved.id)
    await deleteMovementEntry(saved.id)

    expect(await listMovementEntries()).toEqual([])
  })
})
