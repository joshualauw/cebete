import { type Chip, type ChipList, chipLists } from './types'

type DefaultChip = { readonly id: string; readonly label: string }

/**
 * What a new list starts with. The ids are the values entries stored before chips existed, so
 * entries made then already point at their chip.
 */
const defaults: Readonly<Record<ChipList, readonly DefaultChip[]>> = {
  emotion: [
    { id: 'calm', label: 'Calm' },
    { id: 'happy', label: 'Happy' },
    { id: 'grateful', label: 'Grateful' },
    { id: 'hopeful', label: 'Hopeful' },
    { id: 'content', label: 'Content' },
    { id: 'tired', label: 'Tired' },
    { id: 'sad', label: 'Sad' },
    { id: 'anxious', label: 'Anxious' },
    { id: 'stressed', label: 'Stressed' },
    { id: 'angry', label: 'Angry' },
    { id: 'lonely', label: 'Lonely' },
    { id: 'overwhelmed', label: 'Overwhelmed' },
  ],
}

/**
 * The starting chips of the given lists, each list in its own order. Without a choice of lists,
 * every list starts.
 */
export function defaultChips(lists: readonly ChipList[] = chipLists): readonly Chip[] {
  return lists.flatMap((list) =>
    defaults[list].map(({ id, label }, position) => ({ id, list, label, position, hidden: false })),
  )
}
