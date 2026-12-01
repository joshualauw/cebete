import { Box } from '@chakra-ui/react'
import type { ReactElement } from 'react'

import { offeredChips } from '@/chips/choices'
import type { ChipId } from '@/chips/types'
import type { ChipsState } from '@/chips/useChips'

import EmotionPicker from './EmotionPicker'

type EmotionChoiceProps = {
  /** The emotion chips, as read by the form. */
  chips: ChipsState
  /** The emotions chosen so far, in the order they were chosen. */
  selected: readonly ChipId[]
  /** The emotions the entry or record being edited already holds. They stay on offer. */
  own: readonly ChipId[]
  onToggle: (emotion: ChipId) => void
  disabled?: boolean
}

/**
 * The emotion picker with what the chips being read mean for it: empty while they load, a calm
 * message if they cannot be read, and otherwise the active emotions plus any archived one the
 * entry already holds or the user has chosen, so it can still be taken back.
 */
export default function EmotionChoice({
  chips,
  selected,
  own,
  onToggle,
  disabled,
}: EmotionChoiceProps): ReactElement {
  if (chips.status === 'error') {
    return (
      <Box role="status" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
        Your emotions could not be loaded right now. Please close the app and open it again.
      </Box>
    )
  }

  return (
    <EmotionPicker
      chips={chips.status === 'ready' ? offeredChips(chips.chips, [...own, ...selected]) : []}
      selected={selected}
      onToggle={onToggle}
      {...(disabled === undefined ? {} : { disabled })}
    />
  )
}
