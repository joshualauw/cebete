import { Stack, Text } from '@chakra-ui/react'
import type { ReactElement } from 'react'

import EmotionChoice from '@/mood/EmotionChoice'
import EmotionRatings from '@/mood/EmotionRatings'

import Tick from './Tick'
import type { MoodLog } from './useMoodLog'

type MoodLogSectionProps = {
  readonly log: MoodLog
  /** Switches everything off, for example when the entry being edited is gone. */
  readonly disabled?: boolean
}

/**
 * The "Also log how I feel" part of a routine form. Ticking the box reveals the Mood log's own
 * emotion chips and sliders. There is no second date or note field, because the mood takes the
 * entry's time and note. An entry that already has a mood shows its emotions at once, with a
 * second box to choose whether the mood takes the entry's new time and note.
 */
export default function MoodLogSection({
  log,
  disabled = false,
}: MoodLogSectionProps): ReactElement | null {
  if (log.loading) {
    return null
  }

  return (
    <Stack gap="4">
      {log.linked ? null : (
        <Tick
          checked={log.on}
          disabled={disabled}
          label="Also log how I feel"
          onChange={log.setOn}
        />
      )}

      {log.on ? (
        <Stack gap="6">
          <EmotionChoice
            chips={log.emotionChips}
            selected={log.ratings.map(({ emotion }) => emotion)}
            own={log.own}
            onToggle={log.toggleEmotion}
            disabled={disabled}
          />
          <EmotionRatings
            ratings={log.ratings}
            labelOf={log.labelOf}
            onChange={log.rate}
            disabled={disabled}
          />
          {log.ratings.length === 0 ? (
            <Text fontSize="sm" color="fg.muted">
              Choose how you feel to save your entry.
            </Text>
          ) : null}
          {log.linked ? (
            <Tick
              checked={log.follow}
              disabled={disabled}
              label="Also update the mood's time and note"
              onChange={log.setFollow}
            />
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  )
}
