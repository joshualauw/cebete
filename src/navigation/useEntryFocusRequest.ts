import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { entryToFocus } from './focusEntry'

/**
 * The id of the entry this screen was asked to land on, if any. The request is read once, when
 * the screen appears, and then cleared by replacing the history entry, so a reload does not jump
 * again and Back still goes to where the user came from.
 */
export function useEntryFocusRequest(): number | undefined {
  const location = useLocation()
  const navigate = useNavigate()
  const [requested] = useState(() => entryToFocus(location.state))

  useEffect(() => {
    if (requested !== undefined) {
      void navigate(location.pathname, { replace: true, state: null })
    }
  }, [requested, navigate, location.pathname])

  return requested
}
