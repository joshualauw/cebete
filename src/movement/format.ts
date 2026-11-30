import type { ChipId } from '@/chips/types'

/**
 * The exercises of an entry as one phrase, for example "Leg day and Core day". `labelOf` gives
 * the label of a chip by its id.
 */
export function joinExerciseLabels(
  exercises: readonly ChipId[],
  labelOf: (id: ChipId) => string,
): string {
  const labels = exercises.map(labelOf)
  const last = labels.at(-1) ?? ''

  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${last}` : last
}
