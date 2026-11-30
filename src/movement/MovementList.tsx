import { Box, Heading, Text } from '@chakra-ui/react'
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react'

import { chipLabel } from '@/chips/choices'
import { useChips } from '@/chips/useChips'
import { useLinkedMoods } from '@/routine/useLinkedMoods'

import MovementEntryItem from './MovementEntryItem'
import MovementForm from './MovementForm'
import { useMovementEntries } from './useMovementEntries'

type MovementListProps = {
  /** Switches every Edit and Delete action off, for example while the add form is open. */
  locked?: boolean
  /** Told whenever a form or a question opens or closes in the list. */
  onBusyChange?: (busy: boolean) => void
  /** Told what to say politely to assistive technology after an entry changed. */
  onAnnounce?: (message: string) => void
  /** The id of an entry to land on: it is scrolled into view and focused once. */
  focusEntryId?: number | undefined
}

function entriesLeft(count: number): string {
  if (count === 0) {
    return 'No entries left.'
  }

  return count === 1 ? '1 entry left.' : `${String(count)} entries left.`
}

/**
 * All movement entries, newest first, with a friendly message when there are none. An entry can
 * be edited in place or deleted behind a question, one at a time.
 */
export default function MovementList({
  locked = false,
  onBusyChange,
  onAnnounce,
  focusEntryId,
}: MovementListProps): ReactElement | null {
  const state = useMovementEntries()
  const exerciseChips = useChips('exercise')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [askingId, setAskingId] = useState<number | null>(null)
  const [returnedId, setReturnedId] = useState<number | null>(null)
  const regionRef = useRef<HTMLElement>(null)
  const [pendingJump, setPendingJump] = useState(focusEntryId)
  const emotionChips = useChips('emotion')
  const emotionLabelOf =
    emotionChips.status === 'ready' ? (id: string) => chipLabel(emotionChips.chips, id) : undefined
  const moods = useLinkedMoods('movement')
  const clearPendingJump = useCallback(() => {
    setPendingJump(undefined)
  }, [])

  const entries = state.status === 'ready' ? state.entries : []
  const chips = exerciseChips.status === 'ready' ? exerciseChips.chips : []
  // An entry that vanishes while its form or question is open leaves nothing to edit or delete.
  const activeEditingId = entries.some((entry) => entry.id === editingId) ? editingId : null
  const activeAskingId = entries.some((entry) => entry.id === askingId) ? askingId : null
  const busy = activeEditingId !== null || activeAskingId !== null

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  // Show nothing while the first read is under way, so the empty state never flashes by mistake.
  // The exercise names are part of what an entry shows, so both reads must finish first.
  if (state.status === 'loading' || exerciseChips.status === 'loading') {
    return null
  }

  if (state.status === 'error' || exerciseChips.status === 'error') {
    return (
      <Box role="status" bg="bg.error" color="fg.error" borderRadius="xl" p="4">
        Your movement entries could not be loaded right now. Please close the app and open it again.
      </Box>
    )
  }

  function handleDeleted(): void {
    setAskingId(null)
    onAnnounce?.(`Entry deleted. ${entriesLeft(Math.max(entries.length - 1, 0))}`)
    // The deleted entry is about to disappear, so keep the user's place in the list.
    regionRef.current?.focus()
  }

  function closeForm(id: number): void {
    setEditingId(null)
    setReturnedId(id)
  }

  return (
    <Box as="section" ref={regionRef} aria-label="Movement entries" tabIndex={-1} outline="none">
      {entries.length === 0 ? (
        <Box textAlign="center" py="10">
          <Heading as="h2" size="lg" color="colorPalette.fg">
            No movement entries yet
          </Heading>
          <Text mt="2" color="fg.muted">
            Add your first workout to start keeping track of how you move.
          </Text>
        </Box>
      ) : (
        <Box as="ul" display="flex" flexDirection="column" gap="3" listStyleType="none" m="0" p="0">
          {entries.map((entry) =>
            entry.id === activeEditingId ? (
              <Box as="li" key={entry.id}>
                <MovementForm
                  entry={entry}
                  onSaved={() => {
                    onAnnounce?.('Entry updated.')
                  }}
                  onDone={() => {
                    closeForm(entry.id)
                  }}
                />
              </Box>
            ) : (
              <MovementEntryItem
                key={entry.id}
                entry={entry}
                labelOf={(id) => chipLabel(chips, id)}
                onEdit={() => {
                  onAnnounce?.('')
                  setReturnedId(null)
                  setEditingId(entry.id)
                }}
                asking={entry.id === activeAskingId}
                onAskDelete={() => {
                  onAnnounce?.('')
                  setAskingId(entry.id)
                }}
                onKeep={() => {
                  setAskingId(null)
                }}
                onDeleted={handleDeleted}
                actionsDisabled={locked || (busy && entry.id !== activeAskingId)}
                focusEdit={entry.id === returnedId}
                jumpTarget={entry.id === pendingJump}
                onJumped={clearPendingJump}
                mood={moods.get(entry.id)}
                emotionLabelOf={emotionLabelOf}
              />
            ),
          )}
        </Box>
      )}
    </Box>
  )
}
