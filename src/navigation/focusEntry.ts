/**
 * A request, carried in the navigation history entry, for a screen to land on one entry of its
 * list: it is scrolled into view and focused. It is sent by the links that jump between a mood
 * entry and the routine entry it came from.
 */
export type FocusEntryRequest = { readonly focusEntry: number }

/** The request to land on the entry with this id. */
export function focusEntryRequest(id: number): FocusEntryRequest {
  return { focusEntry: id }
}

/** The id of the entry a history note asks to land on. Anything else is ignored. */
export function entryToFocus(state: unknown): number | undefined {
  if (typeof state !== 'object' || state === null || !('focusEntry' in state)) {
    return undefined
  }

  const id = state.focusEntry

  return typeof id === 'number' && Number.isInteger(id) && id >= 0 ? id : undefined
}
