/** The lists of chips the user can choose from. Each list belongs to one tracker. */
export const chipLists = ['exercise', 'activity', 'emotion'] as const

export type ChipList = (typeof chipLists)[number]

/**
 * The stable identity of a chip. Entries store it instead of the chip's text, so a label can
 * change later without touching any entry.
 */
export type ChipId = string

/** One choice in a list, for example the exercise "Leg day". */
export type Chip = {
  readonly id: ChipId
  readonly list: ChipList
  readonly label: string
  /** Where the chip sits in its list, lowest first. */
  readonly position: number
  /** Stored as `hidden`; the user sees it as archived. An archived chip is no longer offered, but entries that use it keep showing it. */
  readonly hidden: boolean
}

export function isChipList(value: unknown): value is ChipList {
  return chipLists.some((list) => list === value)
}
