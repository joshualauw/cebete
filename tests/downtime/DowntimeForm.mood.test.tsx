import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import DowntimeForm from '@/downtime/DowntimeForm'
import { addDowntimeEntry } from '@/downtime/repository'
import type { DowntimeEntry } from '@/downtime/types'
import { addMoodEntry, updateMoodEntry } from '@/mood/repository'
import { saveWithMood } from '@/routine/moodLink'
import { renderWithChips, renderWithProviders } from '@tests/helpers/render'

// A moment well in the past, with seconds and milliseconds the date field cannot show.
const OPENED_AT = new Date(2026, 5, 10, 14, 35, 42, 123).getTime()
const DONE_AT = new Date(2026, 0, 4, 18, 45, 12, 345).getTime()

beforeEach(async () => {
  await db.downtimeEntries.clear()
  await db.moodEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function chooseActivity(label: string): void {
  fireEvent.click(screen.getByRole('radio', { name: label }))
}

function typeMinutes(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value } })
}

function typeNote(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: /note/i }), { target: { value } })
}

function tickMood(): void {
  fireEvent.click(screen.getByRole('checkbox', { name: 'Also log how I feel' }))
}

function feel(label: string): void {
  fireEvent.click(screen.getByRole('checkbox', { name: label }))
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

async function ready(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
}

describe('DowntimeForm: logging a mood while adding', () => {
  it('offers the box unticked, below the note, and saves no mood when it stays unticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    expect(screen.getByRole('checkbox', { name: 'Also log how I feel' })).not.toBeChecked()

    chooseActivity('Gaming')
    typeMinutes('45')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.downtimeEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('saves the entry and a mood with its time, its note and a source, in one go', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    chooseActivity('Gaming')
    typeMinutes('45')
    typeNote('I beat the boss, so fun')
    tickMood()
    feel('Happy')
    fireEvent.change(screen.getByRole('slider', { name: 'Happy intensity' }), {
      target: { value: '9' },
    })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    const [entry] = await db.downtimeEntries.toArray()

    expect(entry).toMatchObject({ doneAt: OPENED_AT, activity: 'gaming', minutes: 45 })
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: [{ emotion: 'happy', intensity: 9 }],
        createdAt: OPENED_AT,
        note: 'I beat the boss, so fun',
        source: { tracker: 'downtime', id: entry?.id },
      },
    ])
  })

  it('uses the time the user chose for the entry as the mood time', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    chooseActivity('Reading')
    typeMinutes('30')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-09T07:30' },
    })
    tickMood()
    feel('Calm')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.moodEntries.toArray())[0]?.createdAt).toBe(
      new Date(2026, 5, 9, 7, 30).getTime(),
    )
  })

  it('cannot be saved with the box ticked and no emotion chosen, and says what to do', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    chooseActivity('Gaming')
    typeMinutes('45')
    tickMood()

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText('Choose how you feel to save your entry.')).toBeInTheDocument()

    feel('Happy')

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('saves nothing when unticking drops the chosen emotions and the entry is then saved', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    chooseActivity('Gaming')
    typeMinutes('45')
    tickMood()
    feel('Happy')
    tickMood()
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.moodEntries.count()).toBe(0)
  })

  it('saves neither when saving fails, keeps everything chosen and typed, and works on retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.moodEntries, 'add').mockRejectedValueOnce(new Error('storage unavailable'))
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    chooseActivity('Gaming')
    typeMinutes('45')
    typeNote('a long evening')
    tickMood()
    feel('Happy')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
    expect(screen.getByRole('checkbox', { name: 'Happy' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('a long evening')

    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.downtimeEntries.count()).toBe(1)
    expect(await db.moodEntries.count()).toBe(1)
  })

  it('saves neither when the entry breaks a rule, and explains it', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    chooseActivity('Gaming')
    typeMinutes('0')
    tickMood()
    feel('Happy')
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/whole number of minutes/i)
    expect(await db.downtimeEntries.count()).toBe(0)
    expect(await db.moodEntries.count()).toBe(0)
  })
})

describe('DowntimeForm: editing an entry that has a mood', () => {
  let saved: DowntimeEntry

  beforeEach(async () => {
    saved = await saveWithMood({
      tracker: 'downtime',
      save: () =>
        addDowntimeEntry({ doneAt: DONE_AT, activity: 'gaming', minutes: 45, note: 'first note' }),
      momentOf: (entry) => entry.doneAt,
      mood: { kind: 'create', emotions: [{ emotion: 'happy', intensity: 8 }] },
    })
  })

  it('shows the mood emotions at once, with no box to log one, and the update box ticked', async () => {
    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')

    expect(await screen.findByRole('checkbox', { name: 'Happy' })).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Happy intensity' })).toHaveValue('8')
    expect(screen.queryByRole('checkbox', { name: 'Also log how I feel' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).toBeChecked()
  })

  it('cannot be saved until the mood has been looked up', async () => {
    renderWithProviders(<DowntimeForm entry={saved} onDone={() => undefined} />)

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

    await ready()
  })

  it('changes the emotions, and copies the new time and note when the update box is ticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })
    await ready()

    feel('Happy')
    feel('Calm')
    typeNote('second note')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-01-04T19:30' },
    })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.moodEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        emotions: [{ emotion: 'calm', intensity: 5 }],
        createdAt: new Date(2026, 0, 4, 19, 30).getTime(),
        note: 'second note',
        source: { tracker: 'downtime', id: saved.id },
      },
    ])
  })

  it('leaves the mood own time and note alone when the update box is unticked', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })
    await ready()

    fireEvent.click(screen.getByRole('checkbox', { name: "Also update the mood's time and note" }))
    typeNote('second note')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.downtimeEntries.toArray())[0]).toMatchObject({ note: 'second note' })
    expect((await db.moodEntries.toArray())[0]).toMatchObject({
      note: 'first note',
      createdAt: DONE_AT,
      source: { tracker: 'downtime', id: saved.id },
    })
  })

  it('starts the update box unticked when the mood note no longer matches the entry', async () => {
    const [mood] = await db.moodEntries.toArray()

    if (!mood) {
      throw new Error('The mood is missing')
    }
    await updateMoodEntry(mood.id, {
      emotions: mood.emotions,
      note: 'my own words',
      createdAt: mood.createdAt,
    })

    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })

    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).not.toBeChecked()
  })

  it('starts the update box unticked when the mood time no longer matches the entry', async () => {
    const [mood] = await db.moodEntries.toArray()

    if (!mood) {
      throw new Error('The mood is missing')
    }
    await updateMoodEntry(mood.id, {
      emotions: mood.emotions,
      note: 'first note',
      createdAt: DONE_AT + 60_000,
    })

    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })

    expect(
      screen.getByRole('checkbox', { name: "Also update the mood's time and note" }),
    ).not.toBeChecked()
  })

  it('cannot be saved with every emotion taken away, since the mood stays', async () => {
    await renderWithChips(<DowntimeForm entry={saved} onDone={() => undefined} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })
    await ready()

    feel('Happy')

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByText('Choose how you feel to save your entry.')).toBeInTheDocument()
  })

  it('does not bring back a mood that was deleted while the form was open', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm entry={saved} onDone={onDone} />, 'radio')
    await screen.findByRole('checkbox', { name: 'Happy' })
    await ready()
    await db.moodEntries.clear()

    typeNote('second note')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.moodEntries.count()).toBe(0)
    expect((await db.downtimeEntries.toArray())[0]).toMatchObject({ note: 'second note' })
  })
})

describe('DowntimeForm: editing an entry that has no mood', () => {
  it('offers the box, so a mood can be added afterwards, from the entry saved values', async () => {
    const plain = await addDowntimeEntry({
      doneAt: DONE_AT,
      activity: 'writing',
      minutes: 25,
      note: 'a page',
    })
    await addMoodEntry({ emotions: [{ emotion: 'sad', intensity: 3 }], createdAt: DONE_AT })
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm entry={plain} onDone={onDone} />, 'radio')
    await ready()

    expect(screen.getByRole('checkbox', { name: 'Also log how I feel' })).not.toBeChecked()

    tickMood()
    feel('Calm')
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })

    const moods = await db.moodEntries.toArray()

    expect(moods).toHaveLength(2)
    expect(moods).toContainEqual({
      id: expect.any(Number) as number,
      emotions: [{ emotion: 'calm', intensity: 5 }],
      createdAt: DONE_AT,
      note: 'a page',
      source: { tracker: 'downtime', id: plain.id },
    })
  })
})
