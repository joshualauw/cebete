/** The address of each section. The current section is part of the address. */
export const paths = {
  home: '/',
  mood: '/mood',
  thoughts: '/thoughts',
  /** One thought record, opened from the Thoughts list. */
  thoughtRecord: '/thoughts/:id',
  /** The coping library, entered from Home. It has no bar item of its own. */
  coping: '/coping',
  /** The quick "settle now" screen, entered from Home. It has no bar item of its own. */
  settle: '/settle',
  settings: '/settings',
  /** Where the user manages their chips, reached from Settings. It leads to the first tab. */
  manageChips: '/settings/chips',
  manageChipsExercises: '/settings/chips/exercises',
  manageChipsActivities: '/settings/chips/activities',
  manageChipsEmotions: '/settings/chips/emotions',
  /** The Routine section. It has no screen of its own and leads straight to the sleep log. */
  routine: '/routine',
  sleep: '/routine/sleep',
  movement: '/routine/movement',
  downtime: '/routine/downtime',
} as const

export function thoughtRecordPath(id: number): string {
  return `${paths.thoughts}/${String(id)}`
}
