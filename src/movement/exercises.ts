/**
 * The exercises a movement entry can name. A preset list (not free text) keeps the log
 * consistent; anything else goes in the note.
 */
export const exercises = ['fullBody', 'legDay', 'coreDay', 'jogging', 'sport'] as const

export type Exercise = (typeof exercises)[number]

const labels: Readonly<Record<Exercise, string>> = {
  fullBody: 'Full body',
  legDay: 'Leg day',
  coreDay: 'Core day',
  jogging: 'Jogging',
  sport: 'Sport',
}

export function isExercise(value: unknown): value is Exercise {
  return exercises.some((exercise) => exercise === value)
}

/** The exercise as shown to the user, for example "Leg day". */
export function exerciseLabel(exercise: Exercise): string {
  return labels[exercise]
}
