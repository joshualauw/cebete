import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { addMoodEntry, clearMoodSource, listMoodEntries, updateMoodEntry } from '@/mood/repository'
import { oneEmotion } from '@tests/helpers/mood'

const NOW = 10_000_000

// The report remembers what it last said, so every test starts from "nothing unreadable".
beforeEach(async () => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  await db.moodEntries.clear()
  await listMoodEntries()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('a mood entry with a source', () => {
  it('is stored and listed with its source', async () => {
    const saved = await addMoodEntry({
      ...oneEmotion('happy', 8),
      source: { tracker: 'downtime', id: 4 },
    })

    expect(saved.source).toEqual({ tracker: 'downtime', id: 4 })
    expect(await db.moodEntries.get(saved.id)).toEqual(saved)
    expect(await listMoodEntries()).toEqual([saved])
  })

  it('has no source when none was given', async () => {
    const saved = await addMoodEntry(oneEmotion('calm', 4))

    expect('source' in saved).toBe(false)
    expect((await listMoodEntries())[0]).not.toHaveProperty('source')
  })

  it('keeps its source when it is edited, even though the edit never carries one', async () => {
    const saved = await addMoodEntry({
      ...oneEmotion('calm', 4),
      note: 'first',
      source: { tracker: 'sleep', id: 2 },
    })

    const updated = await updateMoodEntry(saved.id, {
      ...oneEmotion('sad', 7),
      note: 'second',
      createdAt: 5_000,
    })

    expect(updated).toEqual({
      id: saved.id,
      emotions: [{ emotion: 'sad', intensity: 7 }],
      note: 'second',
      createdAt: 5_000,
      source: { tracker: 'sleep', id: 2 },
    })
    expect(await db.moodEntries.get(saved.id)).toEqual(updated)
  })

  it('cannot be given a source by an edit', async () => {
    const saved = await addMoodEntry(oneEmotion('calm', 4))

    const updated = await updateMoodEntry(saved.id, {
      ...oneEmotion('calm', 4),
      createdAt: 5_000,
      source: { tracker: 'movement', id: 9 },
    })

    expect('source' in updated).toBe(false)
    expect(await db.moodEntries.get(saved.id)).not.toHaveProperty('source')
  })

  it('keeps its time and note freely editable, so they may differ from the routine entry', async () => {
    const saved = await addMoodEntry({
      ...oneEmotion('happy', 8),
      note: 'matches the routine note',
      source: { tracker: 'downtime', id: 4 },
    })

    const updated = await updateMoodEntry(saved.id, {
      ...oneEmotion('happy', 8),
      note: 'my own words',
      createdAt: 1_000,
    })

    expect(updated).toMatchObject({ note: 'my own words', createdAt: 1_000 })
    expect(updated.source).toEqual({ tracker: 'downtime', id: 4 })
  })
})

describe('clearMoodSource', () => {
  it('takes the source off and keeps everything else', async () => {
    const saved = await addMoodEntry({
      emotions: [
        { emotion: 'happy', intensity: 8 },
        { emotion: 'calm', intensity: 6 },
      ],
      note: 'beat the boss',
      createdAt: 1_000,
      source: { tracker: 'downtime', id: 4 },
    })

    await clearMoodSource(saved.id)

    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: saved.id,
        emotions: [
          { emotion: 'happy', intensity: 8 },
          { emotion: 'calm', intensity: 6 },
        ],
        note: 'beat the boss',
        createdAt: 1_000,
      },
    ])
  })

  it('does nothing for an entry that has no source', async () => {
    const saved = await addMoodEntry(oneEmotion('calm', 4))
    const before = await db.moodEntries.toArray()

    await clearMoodSource(saved.id)

    expect(await db.moodEntries.toArray()).toEqual(before)
  })

  it('does nothing for an entry that is gone, and creates nothing', async () => {
    await clearMoodSource(999)

    expect(await db.moodEntries.count()).toBe(0)
  })
})

describe('a stored mood entry with a source that is not well formed', () => {
  it.each([
    ['an unknown tracker', { tracker: 'mood', id: 1 }],
    ['an id that is a fraction', { tracker: 'sleep', id: 1.5 }],
    ['text instead of a source', 'sleep 1'],
    ['null', null],
  ])('is still listed, without the source, with %s', async (_label, source) => {
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: 1_000,
      note: 'still here',
      source,
    })

    const entries = await listMoodEntries()

    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ note: 'still here' })
    expect(entries[0]).not.toHaveProperty('source')
  })

  it('is neither deleted nor reported as unreadable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: 1_000,
      source: { tracker: 'mood', id: 1 },
    })

    await listMoodEntries()

    expect(await db.moodEntries.count()).toBe(1)
    expect(warn).not.toHaveBeenCalled()
  })

  it('loses the bad source when the entry is edited, and keeps the rest', async () => {
    const id = await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: 1_000,
      source: { tracker: 'mood', id: 1 },
    })

    expect(typeof id).toBe('number')

    const updated = await updateMoodEntry(Number(id), {
      ...oneEmotion('happy', 9),
      createdAt: 1_000,
    })

    expect(updated).not.toHaveProperty('source')
    expect(await db.moodEntries.count()).toBe(1)
  })
})
