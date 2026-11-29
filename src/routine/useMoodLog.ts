import { useEffect, useState } from 'react'

import type { Emotion } from '@/mood/emotions'
import { rateEmotion, toggleEmotionRating } from '@/mood/ratings'
import type { SourceTracker } from '@/mood/source'
import type { EmotionRating, MoodEntry } from '@/mood/types'

import { findLinkedMood, type MoodAction } from './moodLink'

/** A routine entry being edited, as the mood section needs to know it. */
export type MoodLogEntry = {
  readonly id: number
  /** The moment the entry is saved with, which is the time of a mood made from it. */
  readonly moment: number
  readonly note: string | undefined
}

type MoodLogOptions = {
  readonly tracker: SourceTracker
  /** The entry being edited. Without it the form adds a new entry. */
  readonly entry?: MoodLogEntry
}

/** Whether the mood linked to the entry being edited has been looked up yet, and what it is. */
type Lookup =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly mood: MoodEntry | undefined }

export type MoodLog = {
  /** True while the mood of the entry being edited is being looked up. */
  readonly loading: boolean
  /** Whether the entry being edited already has a mood. */
  readonly linked: boolean
  /** Whether a mood is being logged: the box is ticked, or the entry already has one. */
  readonly on: boolean
  readonly ratings: readonly EmotionRating[]
  /** Whether Save may use the new time and note for the mood too. Only for an entry with a mood. */
  readonly follow: boolean
  /** Whether the form may be saved as far as the mood is concerned. */
  readonly canSave: boolean
  readonly setOn: (on: boolean) => void
  readonly toggleEmotion: (emotion: Emotion) => void
  readonly rate: (emotion: Emotion, intensity: number) => void
  readonly setFollow: (follow: boolean) => void
  /** What to do with the mood when the form is saved. */
  readonly action: () => MoodAction
}

/**
 * The state of the "Also log how I feel" part of a routine form. When adding, it starts off. When
 * editing, it looks up the mood linked to the entry and starts from it: the mood's emotions, and
 * the choice to copy the new time and note to it, ticked only while they still match the entry's.
 */
export function useMoodLog({ tracker, entry }: MoodLogOptions): MoodLog {
  const [lookup, setLookup] = useState<Lookup>(
    entry ? { status: 'loading' } : { status: 'ready', mood: undefined },
  )
  const [on, setOnState] = useState(false)
  const [ratings, setRatings] = useState<readonly EmotionRating[]>([])
  const [follow, setFollow] = useState(false)
  // Taken once, when the form opens, so a change to the entry underneath never wipes the user's edits.
  const [opened] = useState(entry)

  useEffect(() => {
    if (opened === undefined) {
      return undefined
    }

    let cancelled = false

    findLinkedMood(tracker, opened.id)
      .then((mood) => {
        if (cancelled) {
          return
        }

        if (mood) {
          setRatings(mood.emotions)
          setFollow(mood.createdAt === opened.moment && (mood.note ?? '') === (opened.note ?? ''))
        }
        setLookup({ status: 'ready', mood })
      })
      .catch((error: unknown) => {
        console.error('The mood of this entry could not be looked up', error)
        if (!cancelled) {
          setLookup({ status: 'ready', mood: undefined })
        }
      })

    return () => {
      cancelled = true
    }
  }, [tracker, opened])

  const loading = lookup.status === 'loading'
  const linked = lookup.status === 'ready' && lookup.mood !== undefined
  const active = on || linked

  function setOn(next: boolean): void {
    setOnState(next)
    // Unticking drops what was chosen, so nothing is saved by mistake.
    if (!next) {
      setRatings([])
    }
  }

  function action(): MoodAction {
    if (linked) {
      return { kind: 'update', emotions: ratings, followTimeAndNote: follow }
    }

    return on ? { kind: 'create', emotions: ratings } : { kind: 'none' }
  }

  return {
    loading,
    linked,
    on: active,
    ratings,
    follow,
    canSave: !loading && (!active || ratings.length > 0),
    setOn,
    toggleEmotion: (emotion) => {
      setRatings((current) => toggleEmotionRating(current, emotion))
    },
    rate: (emotion, intensity) => {
      setRatings((current) => rateEmotion(current, emotion, intensity))
    },
    setFollow,
    action,
  }
}
