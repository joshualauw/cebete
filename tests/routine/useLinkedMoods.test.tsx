import { screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/db/db'
import type { SourceTracker } from '@/mood/source'
import { useLinkedMoods } from '@/routine/useLinkedMoods'
import { renderWithProviders } from '@tests/helpers/render'

beforeEach(async () => {
  await db.moodEntries.clear()
})

/** Shows the map as text: "entry id: mood id" for each entry that has a mood. */
function Harness({ tracker }: { tracker: SourceTracker }): ReactElement {
  const moods = useLinkedMoods(tracker)

  return (
    <output aria-label="moods">
      {[...moods.entries()]
        .map(([entryId, mood]) => `${String(entryId)}:${String(mood.id)}`)
        .join(' ')}
    </output>
  )
}

async function addMood(tracker: SourceTracker | undefined, entryId: number): Promise<number> {
  return db.moodEntries.add({
    emotions: [{ emotion: 'happy', intensity: 8 }],
    createdAt: 1_000,
    ...(tracker === undefined ? {} : { source: { tracker, id: entryId } }),
  })
}

describe('useLinkedMoods', () => {
  it('maps each entry of the tracker to its mood', async () => {
    const first = await addMood('downtime', 4)
    const second = await addMood('downtime', 9)

    renderWithProviders(<Harness tracker="downtime" />)

    await waitFor(() => {
      expect(screen.getByLabelText('moods')).toHaveTextContent(
        `4:${String(first)} 9:${String(second)}`,
      )
    })
  })

  it('leaves out other trackers, and moods with no source', async () => {
    const mine = await addMood('sleep', 4)
    await addMood('downtime', 4)
    await addMood('movement', 4)
    await addMood(undefined, 4)

    renderWithProviders(<Harness tracker="sleep" />)

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe(`4:${String(mine)}`)
    })
  })

  it('ignores a mood whose source is not well formed', async () => {
    await db.table('moodEntries').add({
      emotions: [{ emotion: 'calm', intensity: 4 }],
      createdAt: 1_000,
      source: { tracker: 'mood', id: 4 },
    })
    const good = await addMood('downtime', 5)

    renderWithProviders(<Harness tracker="downtime" />)

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe(`5:${String(good)}`)
    })
  })

  it('keeps the earliest when an entry has more than one mood', async () => {
    const first = await addMood('downtime', 4)
    await addMood('downtime', 4)

    renderWithProviders(<Harness tracker="downtime" />)

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe(`4:${String(first)}`)
    })
  })

  it('updates by itself when a mood is added, changed and deleted', async () => {
    renderWithProviders(<Harness tracker="downtime" />)
    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe('')
    })

    const added = await addMood('downtime', 4)

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe(`4:${String(added)}`)
    })

    await db.moodEntries.update(added, { source: { tracker: 'downtime', id: 6 } })

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe(`6:${String(added)}`)
    })

    await db.moodEntries.delete(added)

    await waitFor(() => {
      expect(screen.getByLabelText('moods').textContent).toBe('')
    })
  })
})
