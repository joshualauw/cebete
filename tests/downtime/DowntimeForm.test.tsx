import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { db } from '@/db/db'
import DowntimeForm from '@/downtime/DowntimeForm'
import { toDateTimeFieldValue } from '@/mood/format'
import { renderWithChips } from '@tests/helpers/render'

// A moment well in the past, with seconds and milliseconds the date field cannot show.
const OPENED_AT = new Date(2026, 5, 10, 14, 35, 42, 123).getTime()

beforeEach(async () => {
  await db.downtimeEntries.clear()
  vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function choose(label: string): void {
  fireEvent.click(screen.getByRole('radio', { name: label }))
}

function typeMinutes(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Minutes' }), { target: { value } })
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('DowntimeForm: adding', () => {
  it('opens titled New entry, with focus inside and the time at the current moment', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    expect(screen.getByRole('heading', { name: 'New entry' })).toHaveFocus()
    expect(screen.getByLabelText('Date and time')).toHaveValue(toDateTimeFieldValue(OPENED_AT))
  })

  it('offers the four activities as chips, with none chosen', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    const radios = screen.getAllByRole('radio')

    expect(radios.map((radio) => radio.closest('label')?.textContent)).toEqual([
      'Reading',
      'Gaming',
      'Writing',
      'Meditation',
    ])
    for (const radio of radios) {
      expect(radio).not.toBeChecked()
    }
  })

  it('saves the activity, minutes, time and note, stamping an untouched time with the moment of saving', async () => {
    const onDone = vi.fn()
    const onSaved = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} onSaved={onSaved} />, 'radio')

    choose('Reading')
    typeMinutes(' 45 ')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'a good chapter' },
    })
    vi.spyOn(Date, 'now').mockReturnValue(OPENED_AT + 5 * 60_000 + 456)
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(onSaved).toHaveBeenCalledOnce()
    expect(await db.downtimeEntries.toArray()).toEqual([
      {
        id: expect.any(Number) as number,
        doneAt: OPENED_AT + 5 * 60_000 + 456,
        activity: 'reading',
        minutes: 45,
        note: 'a good chapter',
      },
    ])
  })

  it('saves a time the user changed', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    choose('Writing')
    typeMinutes('20')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-09T07:30' },
    })
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.downtimeEntries.toArray())[0]?.doneAt).toBe(
      new Date(2026, 5, 9, 7, 30).getTime(),
    )
  })

  it('lets only one activity be chosen, the latest tap replacing the earlier one', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    choose('Gaming')
    choose('Meditation')

    expect(screen.getByRole('radio', { name: 'Meditation' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Gaming' })).not.toBeChecked()
  })

  it.each([
    ['no activity and no minutes', undefined, ''],
    ['an activity but no minutes', 'Reading', ''],
    ['an activity but only spaces for minutes', 'Reading', '   '],
    ['minutes but no activity', undefined, '30'],
  ])('cannot be saved with %s, and says what to do', async (_label, activity, minutes) => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    if (activity) {
      choose(activity)
    }
    typeMinutes(minutes)

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(
      screen.getByText('Choose what you did and how many minutes to save your entry.'),
    ).toBeInTheDocument()
  })

  it('can be saved once an activity and minutes are given, and the hint goes away', async () => {
    await renderWithChips(<DowntimeForm onDone={() => undefined} />, 'radio')

    choose('Reading')
    typeMinutes('30')

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    expect(screen.queryByText(/to save your entry/i)).not.toBeInTheDocument()
  })

  it.each([
    ['zero', '0'],
    ['more than 720', '721'],
    ['a fraction', '1.5'],
    ['not a number', 'abc'],
    ['negative', '-5'],
  ])(
    'explains minutes that are %s, keeps what was typed and saves nothing',
    async (_label, text) => {
      const onDone = vi.fn()
      await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

      choose('Gaming')
      typeMinutes(text)
      save()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Enter a whole number of minutes from 1 to 720.',
      )
      expect(screen.getByRole('radio', { name: 'Gaming' })).toBeChecked()
      expect(screen.getByRole('textbox', { name: 'Minutes' })).toHaveValue(text)
      expect(onDone).not.toHaveBeenCalled()
      expect(await db.downtimeEntries.count()).toBe(0)
    },
  )

  it.each(['1', '720'])('accepts %s minutes, the edge of the range', async (text) => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    choose('Gaming')
    typeMinutes(text)
    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect((await db.downtimeEntries.toArray())[0]?.minutes).toBe(Number(text))
  })

  it('explains a time in the future, keeps what was typed and saves nothing', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    choose('Reading')
    typeMinutes('30')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2026-06-11T09:00' },
    })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The date and time cannot be in the future.',
    )
    expect(screen.getByRole('radio', { name: 'Reading' })).toBeChecked()
    expect(onDone).not.toHaveBeenCalled()
    expect(await db.downtimeEntries.count()).toBe(0)
  })

  it('closes without saving when the user cancels', async () => {
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    choose('Reading')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDone).toHaveBeenCalledOnce()
  })
})

describe('DowntimeForm: when saving fails', () => {
  it('shows a calm message, stays open, keeps what was chosen, and lets the user try again', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(db.downtimeEntries, 'add').mockRejectedValueOnce(new Error('storage unavailable'))
    const onDone = vi.fn()
    await renderWithChips(<DowntimeForm onDone={onDone} />, 'radio')

    choose('Meditation')
    typeMinutes('15')
    fireEvent.change(screen.getByRole('textbox', { name: /note/i }), {
      target: { value: 'quiet room' },
    })
    save()

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/i)
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: 'Meditation' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Minutes' })).toHaveValue('15')
    expect(screen.getByRole('textbox', { name: /note/i })).toHaveValue('quiet room')
    expect(report).toHaveBeenCalled()

    save()

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce()
    })
    expect(await db.downtimeEntries.count()).toBe(1)
  })
})
