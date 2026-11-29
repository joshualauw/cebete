import { Box, Button, chakra, Flex, Text } from '@chakra-ui/react'
import { type ReactElement, useEffect, useRef } from 'react'
import { LuPencil } from 'react-icons/lu'

import { formatEntryTime } from '@/mood/format'
import ConfirmedRemove from '@/shared/ConfirmedRemove'

import { activityLabel } from './activities'
import { formatMinutes } from './format'
import { deleteDowntimeEntry } from './repository'
import type { DowntimeEntry } from './types'

type DowntimeEntryItemProps = {
  entry: DowntimeEntry
  /** Called when the user chooses Edit. */
  onEdit: () => void
  /** Whether the question "Delete this entry?" is open. The list decides, so only one is open. */
  asking: boolean
  onAskDelete: () => void
  onKeep: () => void
  /** Called after the entry has been deleted. */
  onDeleted: () => void
  /** Switches Edit and Delete off, for example while a form or a question is open. */
  actionsDisabled: boolean
  /** Moves focus to the Edit action when the entry appears, after its form was closed. */
  focusEdit: boolean
}

/** One stretch of downtime: what the user did, for how long, when, and the note. */
export default function DowntimeEntryItem({
  entry,
  onEdit,
  asking,
  onAskDelete,
  onKeep,
  onDeleted,
  actionsDisabled,
  focusEdit,
}: DowntimeEntryItemProps): ReactElement {
  const editRef = useRef<HTMLButtonElement>(null)

  // Coming back from the edit form, put focus on the Edit action so the user keeps their place.
  useEffect(() => {
    if (focusEdit) {
      editRef.current?.focus()
    }
  }, [focusEdit])

  const what = activityLabel(entry.activity)
  const length = formatMinutes(entry.minutes)
  const when = formatEntryTime(entry.doneAt)
  const name = `the downtime entry, ${what}, ${length}, ${when}`

  return (
    <Box as="li" bg="bg" borderWidth="1px" borderColor="border" borderRadius="xl" p="4">
      <Flex align="baseline" justify="space-between" gap="3">
        <Text fontSize="lg" fontWeight="semibold" color="colorPalette.fg">
          {what}
        </Text>
        <Text fontWeight="medium">{length}</Text>
      </Flex>
      <chakra.time
        display="block"
        mt="1"
        fontSize="sm"
        color="fg.muted"
        dateTime={new Date(entry.doneAt).toISOString()}
      >
        {when}
      </chakra.time>
      {entry.note ? (
        <Text mt="2" whiteSpace="pre-wrap" overflowWrap="anywhere">
          {entry.note}
        </Text>
      ) : null}

      <Flex mt="2" justify="flex-end" align="center" gap="1">
        {asking ? null : (
          <Button
            ref={editRef}
            variant="ghost"
            minH="12"
            disabled={actionsDisabled}
            aria-label={`Edit ${name}`}
            onClick={onEdit}
          >
            <LuPencil aria-hidden="true" />
            Edit
          </Button>
        )}
        <Box flex={asking ? '1' : undefined}>
          <ConfirmedRemove
            buttonLabel="Delete"
            buttonName={`Delete ${name}`}
            groupLabel={`Delete ${name}`}
            question="Delete this entry? This cannot be undone."
            confirmLabel="Yes, delete"
            progressLabel="Deleting…"
            failedMessage="This entry could not be deleted right now. Please try again."
            logMessage="Downtime entry could not be deleted"
            remove={() => deleteDowntimeEntry(entry.id)}
            asking={asking}
            locked={actionsDisabled}
            onAsk={onAskDelete}
            onKeep={onKeep}
            onRemoved={onDeleted}
          />
        </Box>
      </Flex>
    </Box>
  )
}
