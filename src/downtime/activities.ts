/**
 * The activities a downtime entry can name. A preset list (not free text) keeps the log
 * consistent; anything else goes in the note.
 */
export const activities = ['reading', 'gaming', 'writing', 'meditation'] as const

export type Activity = (typeof activities)[number]

const labels: Readonly<Record<Activity, string>> = {
  reading: 'Reading',
  gaming: 'Gaming',
  writing: 'Writing',
  meditation: 'Meditation',
}

export function isActivity(value: unknown): value is Activity {
  return activities.some((activity) => activity === value)
}

/** The activity as shown to the user, for example "Reading". */
export function activityLabel(activity: Activity): string {
  return labels[activity]
}
