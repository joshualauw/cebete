import { fireEvent, screen } from '@testing-library/react'
import { type ReactElement, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import { addMoodEntry } from '@/mood/repository'
import AlsoDeleteMoodOption from '@/routine/AlsoDeleteMoodOption'
import { renderWithProviders } from '@tests/helpers/render'

beforeEach(async () => {
  await db.moodEntries.clear()
})

function Harness({
  id,
  onChange,
}: {
  id: number
  onChange?: (checked: boolean) => void
}): ReactElement {
  const [checked, setChecked] = useState(false)

  return (
    <AlsoDeleteMoodOption
      tracker="downtime"
      id={id}
      checked={checked}
      onChange={(next) => {
        setChecked(next)
        onChange?.(next)
      }}
    />
  )
}

describe('AlsoDeleteMoodOption', () => {
  it('is shown for an entry that has a mood, and is off until ticked', async () => {
    await addMoodEntry({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: 1_000,
      source: { tracker: 'downtime', id: 4 },
    })
    const onChange = vi.fn()
    renderWithProviders(<Harness id={4} onChange={onChange} />)

    const box = await screen.findByRole('checkbox', { name: 'Also delete the mood entry' })

    expect(box).not.toBeChecked()

    fireEvent.click(box)

    expect(box).toBeChecked()
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('is not shown for an entry that has no mood', async () => {
    await addMoodEntry({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: 1_000,
      source: { tracker: 'downtime', id: 4 },
    })

    renderWithProviders(<Harness id={5} />)

    // The other entry's mood has been looked up by now, and it is not this entry's.
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('is not shown for a mood of another tracker with the same id', async () => {
    await addMoodEntry({
      emotions: [{ emotion: 'happy', intensity: 8 }],
      createdAt: 1_000,
      source: { tracker: 'sleep', id: 4 },
    })

    renderWithProviders(<Harness id={4} />)
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
