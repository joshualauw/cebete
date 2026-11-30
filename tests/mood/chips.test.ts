import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { setChipArchived } from '@/chips/changes'
import { db } from '@/db/db'
import { InvalidMoodEntryError } from '@/mood/validation'
import { addMoodEntry, updateMoodEntry } from '@/mood/repository'
import { resetChips } from '@tests/helpers/chips'
import { oneEmotion } from '@tests/helpers/mood'

const WHEN = new Date(2026, 5, 10, 9, 30).getTime()

beforeEach(async () => {
  await resetChips()
  await db.moodEntries.clear()
})

afterEach(async () => {
  await resetChips()
  await db.moodEntries.clear()
})

describe('saving a mood entry against the emotion chips', () => {
  it('accepts every default emotion', async () => {
    for (const emotion of ['calm', 'overwhelmed', 'anxious']) {
      const saved = await addMoodEntry(oneEmotion(emotion, 4))

      expect(saved.emotions).toEqual([{ emotion, intensity: 4 }])
    }

    expect(await db.moodEntries.count()).toBe(3)
  })

  it('refuses an emotion that is not a chip, in plain words, and saves nothing', async () => {
    await expect(addMoodEntry(oneEmotion('bogus', 4))).rejects.toThrow(
      new InvalidMoodEntryError('emotions', 'Choose emotions from the list.'),
    )

    expect(await db.moodEntries.count()).toBe(0)
  })

  it('refuses a chip of another list', async () => {
    await expect(addMoodEntry(oneEmotion('sport', 4))).rejects.toThrow(InvalidMoodEntryError)
    await expect(addMoodEntry(oneEmotion('gaming', 4))).rejects.toThrow(InvalidMoodEntryError)
  })

  it('refuses the whole entry when only one of its emotions is not allowed', async () => {
    await expect(
      addMoodEntry({
        emotions: [
          { emotion: 'calm', intensity: 5 },
          { emotion: 'bogus', intensity: 5 },
        ],
      }),
    ).rejects.toThrow(InvalidMoodEntryError)

    expect(await db.moodEntries.count()).toBe(0)
  })

  it('refuses an archived emotion on a new entry', async () => {
    await setChipArchived('lonely', true)

    await expect(addMoodEntry(oneEmotion('lonely', 4))).rejects.toThrow(InvalidMoodEntryError)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('accepts an emotion the user added themselves', async () => {
    await db.chips.add({
      id: 'wistful',
      list: 'emotion',
      label: 'Wistful',
      position: 12,
      hidden: false,
    })

    const saved = await addMoodEntry(oneEmotion('wistful', 6))

    expect(saved.emotions).toEqual([{ emotion: 'wistful', intensity: 6 }])
  })

  it('lets an entry keep an emotion that was archived after it was saved', async () => {
    const saved = await addMoodEntry({ ...oneEmotion('lonely', 4), createdAt: WHEN })
    await setChipArchived('lonely', true)

    const updated = await updateMoodEntry(saved.id, {
      emotions: [{ emotion: 'lonely', intensity: 9 }],
      note: 'still true',
      createdAt: WHEN,
    })

    expect(updated.emotions).toEqual([{ emotion: 'lonely', intensity: 9 }])
  })

  it('does not let an edit add a different archived emotion', async () => {
    const saved = await addMoodEntry({ ...oneEmotion('calm', 4), createdAt: WHEN })
    await setChipArchived('lonely', true)

    await expect(
      updateMoodEntry(saved.id, {
        emotions: [
          { emotion: 'calm', intensity: 4 },
          { emotion: 'lonely', intensity: 4 },
        ],
        createdAt: WHEN,
      }),
    ).rejects.toThrow(InvalidMoodEntryError)
    expect((await db.moodEntries.get(saved.id))?.emotions).toEqual([
      { emotion: 'calm', intensity: 4 },
    ])
  })

  it('does not let an edit use an emotion that is not a chip', async () => {
    const saved = await addMoodEntry({ ...oneEmotion('calm', 4), createdAt: WHEN })

    await expect(
      updateMoodEntry(saved.id, {
        emotions: [{ emotion: 'bogus', intensity: 4 }],
        createdAt: WHEN,
      }),
    ).rejects.toThrow(InvalidMoodEntryError)
  })

  it('still reports an entry that is gone before it judges the emotions', async () => {
    await expect(
      updateMoodEntry(999, { emotions: [{ emotion: 'bogus', intensity: 4 }], createdAt: WHEN }),
    ).rejects.toThrow(/no longer exists|gone|not exist/i)
  })

  it('keeps the other rules as they were: one to three emotions, ratings 0 to 10', async () => {
    await expect(addMoodEntry({ emotions: [] })).rejects.toThrow(InvalidMoodEntryError)
    await expect(addMoodEntry(oneEmotion('calm', 11))).rejects.toThrow(InvalidMoodEntryError)
  })
})
