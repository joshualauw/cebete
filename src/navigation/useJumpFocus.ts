import { defineStyle } from '@chakra-ui/react'
import { type RefObject, useEffect } from 'react'

import { bottomNavClearance } from './layout'

/**
 * The outline of a card the user was sent to. It is shown only while the card keeps the focus
 * the jump gave it, so clicking around a list never leaves outlines behind.
 */
export const landedStyle = defineStyle({
  '&[data-landed]': {
    outline: '2px solid',
    outlineColor: 'colorPalette.focusRing',
    outlineOffset: '2px',
  },
})

/** The room a landed card keeps clear below it: the bottom bar, and a little more. */
export const landedScrollMarginBottom = `calc(${bottomNavClearance} + 1rem)`

/** How long after landing a card keeps itself in view as its content settles. */
const SETTLE_MS = 1500

/**
 * For a card that may be the target of a jump. When it is, it takes focus, which makes the
 * browser scroll it into view at once, and then tells its list to forget the request, so the
 * card is never pulled back to later, for example when an edit form on it closes.
 */
export function useJumpFocus(
  ref: RefObject<HTMLElement | null>,
  targeted: boolean,
  onJumped: (() => void) | undefined,
): void {
  useEffect(() => {
    const card = ref.current

    if (!targeted || card === null) {
      return
    }

    card.dataset.landed = ''
    card.addEventListener(
      'blur',
      () => {
        delete card.dataset.landed
      },
      { once: true },
    )
    card.focus()

    // Content that loads in a moment later, such as a line about where the entry came from, can
    // make the card grow and slide under the bottom bar. For a short while after landing, a
    // change in its size scrolls it back clear.
    if ('ResizeObserver' in globalThis) {
      const observer = new ResizeObserver(() => {
        card.scrollIntoView({ block: 'nearest' })
      })
      const stop = (): void => {
        observer.disconnect()
      }

      observer.observe(card)
      card.addEventListener('blur', stop, { once: true })
      window.setTimeout(stop, SETTLE_MS)
    }

    onJumped?.()
  }, [ref, targeted, onJumped])
}
