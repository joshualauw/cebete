import { beforeEach, describe, expect, it } from 'vitest'

import { describeCounts } from '@/backup/describe'
import { InvalidBackupError } from '@/backup/errors'
import { createBackup } from '@/backup/export'
import { parseBackup } from '@/backup/parse'
import { restoreBackup } from '@/backup/restore'
import type { ParsedBackup } from '@/backup/types'
import { defaultChips } from '@/chips/defaults'
import type { Chip } from '@/chips/types'
import { isChip } from '@/chips/validation'
import { db } from '@/db/db'
import { backupText, currentTables } from '@tests/helpers/backup'
import { resetChips } from '@tests/helpers/chips'

const WHEN = 1_700_000_000_000
const heldBeforeEmotions = defaultChips(['exercise', 'activity'])
const moods = [{ id: 1, emotions: [{ emotion: 'calm', intensity: 4 }], createdAt: WHEN }]
const records = [
  {
    id: 1,
    emotions: [{ emotion: 'anxious', intensity: 7 }],
    thought: 'I will fail',
    belief: 8,
    createdAt: WHEN,
    challenge: {
      balanced: 'I can cope',
      belief: 3,
      emotions: [{ emotion: 'anxious', intensity: 3 }],
    },
  },
]

beforeEach(async () => {
  await resetChips()
  await db.moodEntries.clear()
  await db.thoughtRecords.clear()
})

function chipsOf(backup: ParsedBackup): Chip[] {
  return (backup.tables.chips ?? []).filter(isChip)
}

function refusal(text: string): string | undefined {
  try {
    parseBackup(text)
  } catch (error) {
    if (error instanceof InvalidBackupError) {
      return error.reason
    }
    throw error
  }

  return undefined
}

describe('a backup made before emotions were chips', () => {
  it('gets the default emotion chips added to the chips it holds, and keeps its entries', async () => {
    const tables = currentTables(moods, records, [], [], [], [], heldBeforeEmotions)

    const parsed = parseBackup(backupText({ version: 9, tables }))

    expect(
      chipsOf(parsed)
        .map((chip) => chip.id)
        .sort(),
    ).toEqual(
      defaultChips()
        .map((chip) => chip.id)
        .sort(),
    )
    expect(parsed.counts.moodEntries).toBe(1)
    expect(parsed.counts.thoughtRecords).toBe(1)

    await restoreBackup(parsed)

    expect(await db.chips.count()).toBe(defaultChips().length)
    expect((await db.moodEntries.toArray())[0]?.emotions).toEqual([
      { emotion: 'calm', intensity: 4 },
    ])
    expect((await db.thoughtRecords.toArray())[0]?.challenge?.emotions).toEqual([
      { emotion: 'anxious', intensity: 3 },
    ])
  })

  it('keeps the exercise and activity chips exactly as the file held them', () => {
    const changed = heldBeforeEmotions.map((chip) =>
      chip.id === 'legDay' ? { ...chip, label: 'Squat day' } : chip,
    )

    const parsed = parseBackup(
      backupText({ version: 9, tables: currentTables([], [], [], [], [], [], changed) }),
    )

    expect(chipsOf(parsed).find((chip) => chip.id === 'legDay')?.label).toBe('Squat day')
  })

  it('does not add an emotion twice when the file somehow holds one already', () => {
    const held = [...heldBeforeEmotions, ...defaultChips(['emotion']).slice(0, 2)]

    const parsed = parseBackup(
      backupText({ version: 9, tables: currentTables([], [], [], [], [], [], held) }),
    )

    expect(chipsOf(parsed).filter((chip) => chip.id === 'calm')).toHaveLength(1)
    expect(chipsOf(parsed)).toHaveLength(defaultChips().length)
  })

  it.each([5, 8])('also reaches a version %i backup, which gets every default chip', (version) => {
    const tables = currentTables(moods, records)

    // A version 8 backup has every table but the chips; a version 5 one predates sleep, movement
    // and downtime as well.
    delete tables.chips
    if (version === 5) {
      delete tables.sleepEntries
      delete tables.movementEntries
      delete tables.downtimeEntries
    }

    expect(chipsOf(parseBackup(backupText({ version, tables })))).toHaveLength(
      defaultChips().length,
    )
  })

  it('is still refused when a chip row in it is malformed', () => {
    const broken = [...heldBeforeEmotions, { id: 'x', list: 'emotion', label: '', position: 0 }]

    expect(
      refusal(backupText({ version: 9, tables: currentTables([], [], [], [], [], [], broken) })),
    ).toBe('damaged')
  })
})

describe('an entry that names an emotion the backup does not hold', () => {
  it('restores with an archived chip for a mood entry, labelled with its id, so nothing is lost', async () => {
    const mood = [{ id: 1, emotions: [{ emotion: 'wistful', intensity: 5 }], createdAt: WHEN }]

    const parsed = parseBackup(backupText({ tables: currentTables(mood) }))
    const added = chipsOf(parsed).find((chip) => chip.id === 'wistful')

    expect(added).toEqual({
      id: 'wistful',
      list: 'emotion',
      label: 'wistful',
      position: 12,
      hidden: true,
    })

    await restoreBackup(parsed)

    expect(await db.moodEntries.count()).toBe(1)
    expect(await db.chips.get('wistful')).toMatchObject({ hidden: true })
  })

  it('does the same, once, for an emotion that a thought record and its challenge both name', () => {
    const wistful = [
      {
        id: 1,
        emotions: [{ emotion: 'wistful', intensity: 5 }],
        thought: 't',
        belief: 5,
        createdAt: WHEN,
        challenge: { balanced: 'b', belief: 2, emotions: [{ emotion: 'wistful', intensity: 2 }] },
      },
    ]

    const chips = chipsOf(parseBackup(backupText({ tables: currentTables([], wistful) })))

    expect(chips.filter((chip) => chip.id === 'wistful')).toHaveLength(1)
    expect(chips.find((chip) => chip.id === 'wistful')).toMatchObject({
      list: 'emotion',
      hidden: true,
    })
  })

  it('catches an emotion that only the challenge of a record names', () => {
    const onlyInChallenge = [
      {
        id: 1,
        emotions: [{ emotion: 'calm', intensity: 5 }],
        thought: 't',
        belief: 5,
        createdAt: WHEN,
        challenge: { balanced: 'b', belief: 2, emotions: [{ emotion: 'calm', intensity: 2 }] },
      },
    ]

    expect(
      chipsOf(parseBackup(backupText({ tables: currentTables([], onlyInChallenge) }))),
    ).toHaveLength(defaultChips().length)
  })

  it('leaves the emotion chips out of the counts in messages', async () => {
    const result = await createBackup()

    expect(describeCounts(result.counts)).not.toMatch(/chip/i)
  })
})
