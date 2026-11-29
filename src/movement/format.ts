import { type Exercise, exerciseLabel } from './exercises'

/** The exercises of an entry as one phrase, for example "Leg day and Core day". */
export function joinExerciseLabels(exercises: readonly Exercise[]): string {
  const labels = exercises.map(exerciseLabel)
  const last = labels.at(-1) ?? ''

  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${last}` : last
}
