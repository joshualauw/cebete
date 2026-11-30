import { useEffect, useState } from 'react'

import { chipLabel, withoutMissingRatings } from '@/chips/choices'
import type { ChipId } from '@/chips/types'
import { type ChipsState, useChips } from '@/chips/useChips'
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
  /** The emotion chips, as read for the picker. */
  readonly emotionChips: ChipsState
  /** The emotions of the mood being edited, which stay on offer even when archived. */
  readonly own: readonly ChipId[]
  /** The label of an emotion by its id, or nothing until the chips have been read. */
  readonly labelOf: ((id: ChipId) => string) | undefined
  /** Whether Save may use the new time and note for the mood too. Only for an entry with a mood. */
  readonly follow: boolean
  /** Whether the form may be saved as far as the mood is concerned. */
  readonly canSave: boolean
  readonly setOn: (on: boolean) => void
  readonly toggleEmotion: (emotion: ChipId) => void
  readonly rate: (emotion: ChipId, intensity: number) => void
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
  const emotionChips = useChips('emotion')
  const [picked, setPicked] = useState<readonly EmotionRating[]>([])
  const [own, setOwn] = useState<readonly ChipId[]>([])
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
          setPicked(mood.emotions)
          setOwn(mood.emotions.map((rating) => rating.emotion))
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

  // An emotion deleted meanwhile, in another tab, is dropped from what was chosen. The emotions
  // of the mood being edited stay.
  const knownChips = emotionChips.status === 'ready' ? emotionChips.chips : undefined
  const ratings = withoutMissingRatings(picked, knownChips, own)
  const loading = lookup.status === 'loading'
  const linked = lookup.status === 'ready' && lookup.mood !== undefined
  const active = on || linked

  function setOn(next: boolean): void {
    setOnState(next)
    // Unticking drops what was chosen, so nothing is saved by mistake.
    if (!next) {
      setPicked([])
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
    emotionChips,
    own,
    labelOf: knownChips ? (emotion) => chipLabel(knownChips, emotion) : undefined,
    follow,
    canSave: !loading && (!active || ratings.length > 0),
    setOn,
    toggleEmotion: (emotion) => {
      setPicked((current) =>
        toggleEmotionRating(withoutMissingRatings(current, knownChips, own), emotion),
      )
    },
    rate: (emotion, intensity) => {
      setPicked((current) =>
        rateEmotion(withoutMissingRatings(current, knownChips, own), emotion, intensity),
      )
    },
    setFollow,
    action,
  }
}
