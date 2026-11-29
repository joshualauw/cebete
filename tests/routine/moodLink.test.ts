import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import { addDowntimeEntry, updateDowntimeEntry } from '@/downtime/repository'
import type { DowntimeEntry } from '@/downtime/types'
import { addMoodEntry } from '@/mood/repository'
import type { EmotionRating } from '@/mood/types'
import { addMovementEntry } from '@/movement/repository'
import { deleteWithMood, findLinkedMood, saveWithMood } from '@/routine/moodLink'
import { addSleepEntry } from '@/sleep/repository'

const HOUR = 60 * 60 * 1000
const WOKE = new Date(2026, 5, 10, 6, 30).getTime()
const DONE = new Date(2026, 5, 10, 20, 0).getTime()

const happy: readonly EmotionRating[] = [{ emotion: 'happy', intensity: 8 }]
const calm: readonly EmotionRating[] = [{ emotion: 'calm', intensity: 6 }]

beforeEach(async () => {
  await db.moodEntries.clear()
  await db.sleepEntries.clear()
  await db.movementEntries.clear()
  await db.downtimeEntries.clear()
})

function newGaming(note?: string): () => Promise<DowntimeEntry> {
  return () =>
    addDowntimeEntry({
      doneAt: DONE,
      activity: 'gaming',
      minutes: 45,
      ...(note === undefined ? {} : { note }),
    })
}

function momentOfDowntime(entry: DowntimeEntry): number {
  return entry.doneAt
}

describe('findLinkedMood', () => {
  it.each(['sleep', 'movement', 'downtime'] as const)(
    'finds the mood that came from a %s entry',
    async (tracker) => {
      const mood = await addMoodEntry({
        emotions: happy,
        createdAt: DONE,
        source: { tracker, id: 5 },
      })

      expect(await findLinkedMood(tracker, 5)).toEqual(mood)
    },
  )

  it('finds nothing for an entry that has no mood', async () => {
    await addMoodEntry({ emotions: happy, createdAt: DONE })

    expect(await findLinkedMood('downtime', 5)).toBeUndefined()
  })

  it('does not mix up the same id in another tracker', async () => {
    await addMoodEntry({ emotions: happy, createdAt: DONE, source: { tracker: 'sleep', id: 5 } })

    expect(await findLinkedMood('downtime', 5)).toBeUndefined()
    expect(await findLinkedMood('sleep', 6)).toBeUndefined()
  })

  it('ignores a mood whose source is not well formed', async () => {
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: DONE,
      source: { tracker: 'mood', id: 5 },
    })

    expect(await findLinkedMood('downtime', 5)).toBeUndefined()
  })

  it('takes the earliest when more than one matches', async () => {
    const first = await addMoodEntry({
      emotions: happy,
      createdAt: DONE,
      source: { tracker: 'downtime', id: 5 },
    })
    await addMoodEntry({ emotions: calm, createdAt: DONE, source: { tracker: 'downtime', id: 5 } })

    expect((await findLinkedMood('downtime', 5))?.id).toBe(first.id)
  })
})

describe('saveWithMood: creating a mood', () => {
  it('saves both, the mood with the routine entry moment, note and source', async () => {
    const saved = await saveWithMood({
      tracker: 'downtime',
      save: newGaming('I beat the boss'),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: happy },
    })

    expect(await db.downtimeEntries.count()).toBe(1)
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: happy,
        createdAt: DONE,
        note: 'I beat the boss',
        source: { tracker: 'downtime', id: saved.id },
      },
    ])
  })

  it('gives a mood without a note when the routine note is blank', async () => {
    await saveWithMood({
      tracker: 'downtime',
      save: newGaming('   '),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: happy },
    })

    const [mood] = await db.moodEntries.toArray()

    expect(mood).toBeDefined()
    expect(mood).not.toHaveProperty('note')
  })

  it('uses the wake-up time for a sleep entry, not the bed time', async () => {
    const saved = await saveWithMood({
      tracker: 'sleep',
      save: () =>
        addSleepEntry({ bedTime: WOKE - 7.5 * HOUR, wakeTime: WOKE, note: 'presentation today' }),
      momentOf: (entry) => entry.wakeTime,
      mood: { kind: 'create', emotions: calm },
    })

    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: calm,
        createdAt: WOKE,
        note: 'presentation today',
        source: { tracker: 'sleep', id: saved.id },
      },
    ])
  })

  it('uses the time of a movement entry', async () => {
    const saved = await saveWithMood({
      tracker: 'movement',
      save: () => addMovementEntry({ movedAt: DONE, exercises: ['jogging'] }),
      momentOf: (entry) => entry.movedAt,
      mood: { kind: 'create', emotions: happy },
    })

    expect(await findLinkedMood('movement', saved.id)).toMatchObject({ createdAt: DONE })
  })

  it('saves only the routine entry when no mood is asked for', async () => {
    await saveWithMood({
      tracker: 'downtime',
      save: newGaming(),
      momentOf: momentOfDowntime,
      mood: { kind: 'none' },
    })

    expect(await db.downtimeEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
  })
})

describe('saveWithMood: both or neither', () => {
  it('saves neither when the mood breaks a rule', async () => {
    await expect(
      saveWithMood({
        tracker: 'downtime',
        save: newGaming('note'),
        momentOf: momentOfDowntime,
        mood: { kind: 'create', emotions: [] },
      }),
    ).rejects.toThrow()

    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('saves neither when the routine entry breaks a rule', async () => {
    await expect(
      saveWithMood({
        tracker: 'downtime',
        save: () => addDowntimeEntry({ doneAt: DONE, activity: 'gaming', minutes: 0 }),
        momentOf: momentOfDowntime,
        mood: { kind: 'create', emotions: happy },
      }),
    ).rejects.toThrow()

    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('saves neither when a sleep entry overlaps another', async () => {
    await addSleepEntry({ bedTime: WOKE - 8 * HOUR, wakeTime: WOKE })

    await expect(
      saveWithMood({
        tracker: 'sleep',
        save: () => addSleepEntry({ bedTime: WOKE - 4 * HOUR, wakeTime: WOKE + HOUR }),
        momentOf: (entry) => entry.wakeTime,
        mood: { kind: 'create', emotions: happy },
      }),
    ).rejects.toThrow()

    expect(await db.sleepEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('changes neither when an update of the mood fails', async () => {
    const created = await saveWithMood({
      tracker: 'downtime',
      save: newGaming('first'),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: happy },
    })
    const routineBefore = await db.downtimeEntries.toArray()
    const moodBefore = await db.moodEntries.toArray()

    await expect(
      saveWithMood({
        tracker: 'downtime',
        save: () =>
          updateDowntimeEntry(created.id, {
            doneAt: DONE,
            activity: 'reading',
            minutes: 20,
            note: 'second',
          }),
        momentOf: momentOfDowntime,
        mood: { kind: 'update', emotions: [], followTimeAndNote: true },
      }),
    ).rejects.toThrow()

    expect(await db.downtimeEntries.toArray()).toEqual(routineBefore)
    expect(await db.moodEntries.toArray()).toEqual(moodBefore)
  })
})

describe('saveWithMood: updating the mood', () => {
  async function linkedPair(): Promise<DowntimeEntry> {
    return saveWithMood({
      tracker: 'downtime',
      save: newGaming('first note'),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: happy },
    })
  }

  it('changes the emotions, copies the new time and note when asked, and keeps the link', async () => {
    const created = await linkedPair()
    const later = DONE + HOUR

    await saveWithMood({
      tracker: 'downtime',
      save: () =>
        updateDowntimeEntry(created.id, {
          doneAt: later,
          activity: 'gaming',
          minutes: 45,
          note: 'second note',
        }),
      momentOf: momentOfDowntime,
      mood: { kind: 'update', emotions: calm, followTimeAndNote: true },
    })

    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: calm,
        createdAt: later,
        note: 'second note',
        source: { tracker: 'downtime', id: created.id },
      },
    ])
  })

  it('removes the mood note when the routine note is cleared and the mood follows', async () => {
    const created = await linkedPair()

    await saveWithMood({
      tracker: 'downtime',
      save: () =>
        updateDowntimeEntry(created.id, {
          doneAt: DONE,
          activity: 'gaming',
          minutes: 45,
          note: '  ',
        }),
      momentOf: momentOfDowntime,
      mood: { kind: 'update', emotions: happy, followTimeAndNote: true },
    })

    expect(await db.moodEntries.toArray()).not.toContainEqual(
      expect.objectContaining({ note: expect.any(String) as string }),
    )
  })

  it('keeps the mood own time and note when not asked to follow', async () => {
    const created = await linkedPair()
    const [mood] = await db.moodEntries.toArray()

    await saveWithMood({
      tracker: 'downtime',
      save: () =>
        updateDowntimeEntry(created.id, {
          doneAt: DONE + HOUR,
          activity: 'gaming',
          minutes: 45,
          note: 'second note',
        }),
      momentOf: momentOfDowntime,
      mood: { kind: 'update', emotions: calm, followTimeAndNote: false },
    })

    expect(await db.moodEntries.toArray()).toEqual([
      { ...mood, emotions: calm, source: { tracker: 'downtime', id: created.id } },
    ])
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      createdAt: DONE,
      note: 'first note',
    })
  })

  it('does not bring back a mood that is gone, and still saves the routine entry', async () => {
    const created = await linkedPair()
    await db.moodEntries.clear()

    await saveWithMood({
      tracker: 'downtime',
      save: () =>
        updateDowntimeEntry(created.id, {
          doneAt: DONE,
          activity: 'reading',
          minutes: 30,
        }),
      momentOf: momentOfDowntime,
      mood: { kind: 'update', emotions: calm, followTimeAndNote: true },
    })

    expect(await db.moodEntries.count()).toBe(0)
    expect((await db.downtimeEntries.toArray())[0]).toMatchObject({
      activity: 'reading',
      minutes: 30,
    })
  })

  it('adds a mood to an entry that had none, from its saved values', async () => {
    const plain = await addDowntimeEntry({ doneAt: DONE, activity: 'writing', minutes: 25 })

    await saveWithMood({
      tracker: 'downtime',
      save: () =>
        updateDowntimeEntry(plain.id, {
          doneAt: DONE,
          activity: 'writing',
          minutes: 25,
          note: 'added later',
        }),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: calm },
    })

    expect(await findLinkedMood('downtime', plain.id)).toMatchObject({
      emotions: calm,
      createdAt: DONE,
      note: 'added later',
    })
  })
})

describe('deleteWithMood', () => {
  async function linkedPair(): Promise<DowntimeEntry> {
    return saveWithMood({
      tracker: 'downtime',
      save: newGaming('boss'),
      momentOf: momentOfDowntime,
      mood: { kind: 'create', emotions: happy },
    })
  }

  function removeDowntime(id: number): Promise<void> {
    return db.downtimeEntries.delete(id)
  }

  it('leaves the mood as an ordinary entry, without its source, when not asked to delete it', async () => {
    const created = await linkedPair()

    await deleteWithMood({
      tracker: 'downtime',
      id: created.id,
      remove: removeDowntime,
      alsoDeleteMood: false,
    })

    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: happy,
        createdAt: DONE,
        note: 'boss',
      },
    ])
  })

  it('deletes the mood too when asked', async () => {
    const created = await linkedPair()

    await deleteWithMood({
      tracker: 'downtime',
      id: created.id,
      remove: removeDowntime,
      alsoDeleteMood: true,
    })

    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('leaves the other moods alone', async () => {
    const created = await linkedPair()
    const other = await addMoodEntry({ emotions: calm, createdAt: DONE })

    await deleteWithMood({
      tracker: 'downtime',
      id: created.id,
      remove: removeDowntime,
      alsoDeleteMood: true,
    })

    expect(await db.moodEntries.toArray()).toEqual([other])
  })

  it('deletes an entry that has no mood', async () => {
    const plain = await addDowntimeEntry({ doneAt: DONE, activity: 'reading', minutes: 10 })

    await deleteWithMood({
      tracker: 'downtime',
      id: plain.id,
      remove: removeDowntime,
      alsoDeleteMood: true,
    })

    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('changes nothing when the delete fails', async () => {
    const created = await linkedPair()
    const moodBefore = await db.moodEntries.toArray()

    await expect(
      deleteWithMood({
        tracker: 'downtime',
        id: created.id,
        remove: () => Promise.reject(new Error('storage unavailable')),
        alsoDeleteMood: true,
      }),
    ).rejects.toThrow('storage unavailable')

    expect(await db.downtimeEntries.count()).toBe(1)
    expect(await db.moodEntries.toArray()).toEqual(moodBefore)
  })
})
