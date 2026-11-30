import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { setChipArchived } from '@/chips/changes'
import { db } from '@/db/db'
import { InvalidThoughtRecordError } from '@/thoughts/errors'
import { addThoughtRecord, saveThoughtChallenge, updateThoughtRecord } from '@/thoughts/repository'
import { resetChips } from '@tests/helpers/chips'
import { newThought } from '@tests/helpers/thoughts'

const WHEN = new Date(2026, 5, 10, 9, 30).getTime()

beforeEach(async () => {
  await resetChips()
  await db.thoughtRecords.clear()
})

afterEach(async () => {
  await resetChips()
  await db.thoughtRecords.clear()
})

function feelings(...names: string[]): { emotion: string; intensity: number }[] {
  return names.map((emotion) => ({ emotion, intensity: 6 }))
}

describe('saving a thought record against the emotion chips', () => {
  it('accepts the default emotions', async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious', 'sad') }))

    expect(saved.emotions.map((rating) => rating.emotion)).toEqual(['anxious', 'sad'])
  })

  it('refuses an emotion that is not a chip, in plain words, and saves nothing', async () => {
    await expect(addThoughtRecord(newThought({ emotions: feelings('bogus') }))).rejects.toThrow(
      new InvalidThoughtRecordError('emotions', 'Choose emotions from the list.'),
    )

    expect(await db.thoughtRecords.count()).toBe(0)
  })

  it('refuses a chip of another list', async () => {
    await expect(addThoughtRecord(newThought({ emotions: feelings('legDay') }))).rejects.toThrow(
      InvalidThoughtRecordError,
    )
  })

  it('refuses an archived emotion on a new record', async () => {
    await setChipArchived('anxious', true)

    await expect(addThoughtRecord(newThought({ emotions: feelings('anxious') }))).rejects.toThrow(
      InvalidThoughtRecordError,
    )
    expect(await db.thoughtRecords.count()).toBe(0)
  })

  it('accepts an emotion the user added themselves', async () => {
    await db.chips.add({
      id: 'wistful',
      list: 'emotion',
      label: 'Wistful',
      position: 12,
      hidden: false,
    })

    const saved = await addThoughtRecord(newThought({ emotions: feelings('wistful') }))

    expect(saved.emotions[0]?.emotion).toBe('wistful')
  })

  it('lets a record keep an emotion that was archived after it was saved', async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious', 'sad') }))
    await setChipArchived('anxious', true)

    const updated = await updateThoughtRecord(saved.id, {
      ...newThought({ emotions: feelings('anxious', 'sad'), thought: 'still the same' }),
      createdAt: WHEN,
    })

    expect(updated.emotions.map((rating) => rating.emotion)).toEqual(['anxious', 'sad'])
  })

  it('lets a record keep an emotion that only its challenge holds', async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious') }))
    await saveThoughtChallenge(saved.id, {
      balanced: 'I can cope',
      belief: 3,
      emotions: feelings('anxious'),
    })
    await setChipArchived('anxious', true)

    await expect(
      updateThoughtRecord(saved.id, {
        ...newThought({ emotions: feelings('anxious') }),
        createdAt: WHEN,
      }),
    ).resolves.toMatchObject({ id: saved.id })
  })

  it('does not let an edit add a different archived emotion', async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious') }))
    await setChipArchived('angry', true)

    await expect(
      updateThoughtRecord(saved.id, {
        ...newThought({ emotions: feelings('anxious', 'angry') }),
        createdAt: WHEN,
      }),
    ).rejects.toThrow(InvalidThoughtRecordError)
    expect((await db.thoughtRecords.get(saved.id))?.emotions).toHaveLength(1)
  })

  it('does not let an edit use an emotion that is not a chip', async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious') }))

    await expect(
      updateThoughtRecord(saved.id, {
        ...newThought({ emotions: feelings('bogus') }),
        createdAt: WHEN,
      }),
    ).rejects.toThrow(InvalidThoughtRecordError)
  })

  it("saves a challenge for a record whose emotions have since been archived, since they must match the record's own", async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious', 'sad') }))
    await setChipArchived('anxious', true)
    await setChipArchived('sad', true)

    const challenged = await saveThoughtChallenge(saved.id, {
      balanced: 'I can cope',
      belief: 2,
      emotions: [
        { emotion: 'anxious', intensity: 2 },
        { emotion: 'sad', intensity: 1 },
      ],
    })

    expect(challenged.challenge?.emotions.map((rating) => rating.emotion)).toEqual([
      'anxious',
      'sad',
    ])
  })

  it("keeps the rule that a challenge names exactly the record's own emotions", async () => {
    const saved = await addThoughtRecord(newThought({ emotions: feelings('anxious') }))

    await expect(
      saveThoughtChallenge(saved.id, {
        balanced: 'I can cope',
        belief: 2,
        emotions: feelings('sad'),
      }),
    ).rejects.toThrow(/same as in the record/i)
  })
})
