import { Box, Button, chakra, Flex, Text, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, type SubmitEvent, useEffect, useId, useRef, useState } from 'react'
import { LuArchive, LuChevronDown, LuChevronUp, LuPencil } from 'react-icons/lu'

import { chipErrorMessage } from './rules'
import type { Chip } from './types'

/** The control of a row that focus should return to after a change. */
export type RowControl = 'up' | 'down' | 'rename'

type ChipRowProps = {
  chip: Chip
  /** What the list holds, in one word, for example "exercise". */
  noun: string
  isFirst: boolean
  isLast: boolean
  /** Whether this is the only active chip, which then cannot be archived. */
  onlyOneActive: boolean
  /** Switches every action off, for example while a change is being saved. */
  disabled: boolean
  /** The control to bring focus back to once the list has settled, if focus was lost. */
  focusControl: RowControl | undefined
  onMove: (direction: 'up' | 'down') => void
  onArchive: () => void
  /** Gives the chip this name. It throws when the name breaks a rule. */
  onRename: (label: string) => Promise<void>
}

/**
 * One active chip. On the left, its name on a line of its own and under it Rename and Archive
 * side by side; on the right, a pair of chevron buttons stacked to move it up or down. Each
 * action is named after the chip, which a screen reader hears even where only an icon shows.
 */
export default function ChipRow({
  chip,
  noun,
  isFirst,
  isLast,
  onlyOneActive,
  disabled,
  focusControl,
  onMove,
  onArchive,
  onRename,
}: ChipRowProps): ReactElement {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(chip.label)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rowRef = useRef<HTMLLIElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const renameRef = useRef<HTMLButtonElement>(null)
  const upRef = useRef<HTMLButtonElement>(null)
  const downRef = useRef<HTMLButtonElement>(null)
  const wasRenaming = useRef(false)

  useEffect(() => {
    if (renaming) {
      inputRef.current?.focus()
    } else if (wasRenaming.current) {
      renameRef.current?.focus()
    }
    wasRenaming.current = renaming
  }, [renaming])

  // Moving a row can make the browser drop focus. It is only brought back if it was lost, so
  // this never pulls focus away from somewhere the user has gone.
  useEffect(() => {
    if (!focusControl) {
      return
    }

    const active = document.activeElement

    if (active !== null && active !== document.body && !rowRef.current?.contains(active)) {
      return
    }

    const wanted = { up: upRef, down: downRef, rename: renameRef }[focusControl].current
    const other = focusControl === 'up' ? downRef.current : upRef.current
    const target = wanted && !wanted.disabled ? wanted : other

    target?.focus()
  }, [focusControl, isFirst, isLast])

  function startRenaming(): void {
    setDraft(chip.label)
    setError(null)
    setRenaming(true)
  }

  function stopRenaming(): void {
    setError(null)
    setRenaming(false)
  }

  async function saveRename(): Promise<void> {
    if (saving) {
      return
    }

    setSaving(true)
    setError(null)

    try {
      await onRename(draft)
      setRenaming(false)
    } catch (failure) {
      // What was typed stays in the field, so the user can simply correct it.
      setError(chipErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault()
    void saveRename()
  }

  return (
    <Box
      as="li"
      ref={rowRef}
      bg="bg"
      borderWidth="1px"
      borderColor="border"
      borderRadius="xl"
      p="4"
    >
      {renaming ? (
        <chakra.form onSubmit={handleSubmit}>
          <Flex direction="column" gap="3">
            <chakra.label htmlFor={`${id}-name`} fontWeight="semibold">
              Name of the {noun}
            </chakra.label>
            <chakra.input
              id={`${id}-name`}
              ref={inputRef}
              type="text"
              autoComplete="off"
              value={draft}
              disabled={saving}
              onChange={(event) => {
                setDraft(event.target.value)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  stopRenaming()
                }
              }}
              aria-describedby={error ? errorId : undefined}
              aria-invalid={error ? true : undefined}
              minH="12"
              px="3"
              borderWidth="1px"
              borderColor="border.emphasized"
              borderRadius="lg"
              bg="bg"
              _focusVisible={{
                outline: '2px solid',
                outlineColor: 'colorPalette.focusRing',
                outlineOffset: '2px',
              }}
            />
            {error ? (
              <Box id={errorId} role="alert" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
                {error}
              </Box>
            ) : null}
            <Flex gap="3" wrap="wrap">
              <Button type="submit" size="lg" minH="12" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                minH="12"
                disabled={saving}
                onClick={stopRenaming}
              >
                Cancel
              </Button>
            </Flex>
          </Flex>
        </chakra.form>
      ) : (
        <Flex gap="3">
          <Flex direction="column" gap="3" flex="1" minW="0">
            <Text fontWeight="semibold" overflowWrap="anywhere">
              {chip.label}
            </Text>
            <Flex gap="2" wrap="wrap">
              {/* Compact, and with icons only where there is room, so both fit on one line on a phone. */}
              <Button
                ref={renameRef}
                variant="outline"
                size="sm"
                minH="12"
                px="3"
                disabled={disabled}
                onClick={startRenaming}
              >
                <Box as="span" display={{ base: 'none', sm: 'inline-flex' }} aria-hidden="true">
                  <LuPencil />
                </Box>
                Rename
                <VisuallyHidden> {chip.label}</VisuallyHidden>
              </Button>
              <Button
                variant="outline"
                size="sm"
                minH="12"
                px="3"
                disabled={disabled || onlyOneActive}
                aria-describedby={onlyOneActive ? hintId : undefined}
                onClick={onArchive}
              >
                <Box as="span" display={{ base: 'none', sm: 'inline-flex' }} aria-hidden="true">
                  <LuArchive />
                </Box>
                Archive
                <VisuallyHidden> {chip.label}</VisuallyHidden>
              </Button>
            </Flex>
            {onlyOneActive ? (
              <Text id={hintId} fontSize="sm" color="fg.muted">
                At least one {noun} must stay active.
              </Text>
            ) : null}
          </Flex>
          <Flex direction="column" gap="2" flexShrink="0" alignSelf="center">
            <Button
              ref={upRef}
              variant="outline"
              minW="12"
              minH="12"
              px="0"
              disabled={disabled || isFirst}
              onClick={() => {
                onMove('up')
              }}
            >
              <LuChevronUp aria-hidden="true" />
              <VisuallyHidden>Move {chip.label} up</VisuallyHidden>
            </Button>
            <Button
              ref={downRef}
              variant="outline"
              minW="12"
              minH="12"
              px="0"
              disabled={disabled || isLast}
              onClick={() => {
                onMove('down')
              }}
            >
              <LuChevronDown aria-hidden="true" />
              <VisuallyHidden>Move {chip.label} down</VisuallyHidden>
            </Button>
          </Flex>
        </Flex>
      )}
    </Box>
  )
}
