import type { Chip, ChipId } from './types'

/**
 * The chips a picker offers: every chip that is not archived, plus any archived chip the entry being
 * edited already uses, so the user can still see and remove it. The order is the list's order.
 */
export function offeredChips(chips: readonly Chip[], used: readonly ChipId[]): readonly Chip[] {
  return chips.filter((chip) => !chip.hidden || used.includes(chip.id))
}

/** A chip's label as shown to the user. A chip that is missing shows its stored id instead. */
export function chipLabel(chips: readonly Chip[], id: ChipId): string {
  return chips.find((chip) => chip.id === id)?.label ?? id
}

/**
 * What is left of the chosen ids once chips that no longer exist are dropped, so a form is never
 * stuck on a chip that was deleted meanwhile. An id the entry being edited already holds stays,
 * and while the chips are still loading (`chips` is undefined) nothing is dropped.
 */
export function withoutMissingChips(
  chosen: readonly ChipId[],
  chips: readonly Chip[] | undefined,
  own: readonly ChipId[],
): ChipId[] {
  if (chips === undefined) {
    return [...chosen]
  }

  return chosen.filter((id) => own.includes(id) || chips.some((chip) => chip.id === id))
}

/**
 * Like `withoutMissingChips`, for a list of ratings that each name an emotion. The ratings keep
 * their order and their values, and only those naming a chip that no longer exists are dropped.
 */
export function withoutMissingRatings<T extends { readonly emotion: ChipId }>(
  ratings: readonly T[],
  chips: readonly Chip[] | undefined,
  own: readonly ChipId[],
): T[] {
  if (chips === undefined) {
    return [...ratings]
  }

  return ratings.filter(
    ({ emotion }) => own.includes(emotion) || chips.some((chip) => chip.id === emotion),
  )
}
