import type { ReactElement } from 'react'

import type { SourceTracker } from '@/mood/source'

import Tick from './Tick'
import { useLinkedMood } from './useLinkedMood'

type AlsoDeleteMoodOptionProps = {
  readonly tracker: SourceTracker
  /** The id of the routine entry being deleted. */
  readonly id: number
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}

/**
 * The choice to delete the mood entry together with the routine entry, shown only when the entry
 * has one. It is off until ticked: left off, the mood stays as an ordinary mood entry.
 */
export default function AlsoDeleteMoodOption({
  tracker,
  id,
  checked,
  onChange,
}: AlsoDeleteMoodOptionProps): ReactElement | null {
  const mood = useLinkedMood(tracker, id)

  if (mood === undefined) {
    return null
  }

  return <Tick checked={checked} label="Also delete the mood entry" onChange={onChange} />
}
