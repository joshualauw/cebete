import { Box, Button, Heading, Stack } from '@chakra-ui/react'
import { type ReactElement, useEffect, useId, useRef, useState } from 'react'
import { LuChevronDown, LuChevronUp } from 'react-icons/lu'

import AddChipForm from './AddChipForm'
import ArchivedChipRow from './ArchivedChipRow'
import {
  addChip,
  deleteChip,
  type MoveDirection,
  moveChip,
  renameChip,
  setChipArchived,
} from './changes'
import ChipRow, { type RowControl } from './ChipRow'
import { chipErrorMessage, MAX_CHIPS_PER_LIST } from './rules'
import type { ChipId, ChipList } from './types'
import { useChips } from './useChips'
import { useChipsInUse } from './useChipsInUse'

type ChipListSectionProps = {
  list: ChipList
  /** The name of the section, for example "Exercises". */
  title: string
  /** What the list holds, in one word, for example "exercise". */
  noun: string
  /** Told what to say politely to assistive technology after a change. */
  onAnnounce: (message: string) => void
}

/** Where focus should go once the list has settled after a change, if it was lost. */
type FocusRequest =
  | { readonly kind: 'heading' }
  | { readonly kind: 'toggle' }
  | { readonly kind: 'control'; readonly id: ChipId; readonly control: RowControl }

/**
 * One list of chips to manage: the active chips, in order, with the actions to rename, move and
 * archive each; a field to add one; and, apart and quietly, the archived chips as slim lines in a
 * list that starts folded away, each with a way to unarchive it and, when no entry uses it, to
 * delete it. Changes are saved as they are made, one at a time.
 */
export default function ChipListSection({
  list,
  title,
  noun,
  onAnnounce,
}: ChipListSectionProps): ReactElement | null {
  const titleId = useId()
  const archivedListId = useId()
  const state = useChips(list)
  const usage = useChipsInUse(list)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [askingId, setAskingId] = useState<ChipId | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null)
  const archivedCount =
    state.status === 'ready' ? state.chips.filter((chip) => chip.hidden).length : 0

  // A row that is gone takes the focus with it. The heading, or the button that folds the
  // archived list, is the next best place.
  useEffect(() => {
    if (focusRequest === null || document.activeElement !== document.body) {
      return
    }

    if (focusRequest.kind === 'heading') {
      headingRef.current?.focus()
    } else if (focusRequest.kind === 'toggle') {
      toggleRef.current?.focus()
    }
  }, [focusRequest, state])

  // With nothing archived there is nothing to fold, so the next archived chip starts folded again.
  // Adjusting this state while rendering, as React advises, avoids an extra render from an effect.
  if (archivedCount === 0 && archivedOpen) {
    setArchivedOpen(false)
  }

  if (state.status === 'loading') {
    return null
  }

  if (state.status === 'error') {
    return (
      <Box role="status" bg="bg.error" color="fg.error" borderRadius="xl" p="4">
        Your {noun} chips could not be loaded right now. Please close the app and open it again.
      </Box>
    )
  }

  const active = state.chips.filter((chip) => !chip.hidden)
  const archived = state.chips.filter((chip) => chip.hidden)
  // A question about a chip that has gone is no question, and must not keep the others off.
  const activeAskingId = archived.some((chip) => chip.id === askingId) ? askingId : null

  /** Runs one change. A refused or failed change leaves the list exactly as it was. */
  async function change(
    action: () => Promise<void>,
    announcement: string,
    next: FocusRequest,
  ): Promise<void> {
    if (busy) {
      return
    }

    setBusy(true)
    setMessage(null)

    try {
      await action()
      onAnnounce(announcement)
      setFocusRequest(next)
    } catch (failure) {
      setMessage(chipErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function rename(id: ChipId, label: string): Promise<void> {
    setBusy(true)
    setMessage(null)

    try {
      await renameChip(id, label)
      onAnnounce(`Renamed to ${label.trim()}.`)
    } finally {
      setBusy(false)
    }
  }

  async function add(label: string): Promise<void> {
    setBusy(true)
    setMessage(null)

    try {
      await addChip(list, label)
      onAnnounce(`Added ${label.trim()}.`)
    } finally {
      setBusy(false)
    }
  }

  function move(id: ChipId, label: string, direction: MoveDirection): void {
    void change(() => moveChip(id, direction), `Moved ${label} ${direction}.`, {
      kind: 'control',
      id,
      control: direction,
    })
  }

  return (
    <Box
      as="section"
      aria-labelledby={titleId}
      bg="bg"
      borderWidth="1px"
      borderColor="border"
      borderRadius="xl"
      p="5"
    >
      <Stack gap="5">
        <Heading
          as="h2"
          id={titleId}
          ref={headingRef}
          tabIndex={-1}
          size="lg"
          color="colorPalette.fg"
          outline="none"
        >
          {title}
        </Heading>

        <Box as="ul" display="flex" flexDirection="column" gap="3" listStyleType="none" m="0" p="0">
          {active.map((chip, index) => (
            <ChipRow
              key={chip.id}
              chip={chip}
              noun={noun}
              isFirst={index === 0}
              isLast={index === active.length - 1}
              onlyOneActive={active.length === 1}
              disabled={busy}
              focusControl={
                focusRequest?.kind === 'control' && focusRequest.id === chip.id
                  ? focusRequest.control
                  : undefined
              }
              onMove={(direction) => {
                move(chip.id, chip.label, direction)
              }}
              onArchive={() => {
                void change(() => setChipArchived(chip.id, true), `Archived ${chip.label}.`, {
                  kind: 'heading',
                })
              }}
              onRename={(label) => rename(chip.id, label)}
            />
          ))}
        </Box>

        {message ? (
          <Box role="alert" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
            {message}
          </Box>
        ) : null}

        <AddChipForm
          noun={noun}
          full={state.chips.length >= MAX_CHIPS_PER_LIST}
          disabled={busy}
          onAdd={add}
        />

        {archived.length > 0 ? (
          <Stack gap="2">
            <Heading as="h3" size="md" color="fg.muted">
              <Button
                ref={toggleRef}
                variant="ghost"
                minH="12"
                width="full"
                justifyContent="space-between"
                px="2"
                aria-expanded={archivedOpen}
                aria-controls={archivedListId}
                onClick={() => {
                  setAskingId(null)
                  setArchivedOpen((open) => !open)
                }}
              >
                <span>{archivedOpen ? 'Archived' : `Archived (${String(archived.length)})`}</span>
                {archivedOpen ? (
                  <LuChevronUp aria-hidden="true" />
                ) : (
                  <LuChevronDown aria-hidden="true" />
                )}
              </Button>
            </Heading>
            <Box
              as="ul"
              id={archivedListId}
              hidden={!archivedOpen}
              listStyleType="none"
              m="0"
              p="0"
            >
              {archived.map((chip) => (
                <ArchivedChipRow
                  key={chip.id}
                  chip={chip}
                  deletable={usage.status === 'ready' && !usage.used.has(chip.id)}
                  disabled={busy || (activeAskingId !== null && activeAskingId !== chip.id)}
                  asking={chip.id === activeAskingId}
                  onAsk={() => {
                    setAskingId(chip.id)
                  }}
                  onKeep={() => {
                    setAskingId(null)
                  }}
                  onUnarchive={() => {
                    void change(
                      () => setChipArchived(chip.id, false),
                      `Unarchived ${chip.label}.`,
                      { kind: 'control', id: chip.id, control: 'rename' },
                    )
                  }}
                  onDelete={() => deleteChip(chip.id)}
                  onDeleted={() => {
                    setAskingId(null)
                    onAnnounce(`Deleted ${chip.label}.`)
                    setFocusRequest({ kind: archived.length === 1 ? 'heading' : 'toggle' })
                  }}
                />
              ))}
            </Box>
          </Stack>
        ) : null}
      </Stack>
    </Box>
  )
}
