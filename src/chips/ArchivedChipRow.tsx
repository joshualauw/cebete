import { Box, Button, Flex, Text, VisuallyHidden } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import { LuArchiveRestore } from 'react-icons/lu'

import ConfirmedRemove from '@/shared/ConfirmedRemove'

import { explainChipError } from './rules'
import type { Chip } from './types'

type ArchivedChipRowProps = {
  chip: Chip
  /** Whether no entry uses the chip, which is the only time it can be deleted. */
  deletable: boolean
  /** Switches the actions off, for example while a change is being saved. */
  disabled: boolean
  /** Whether the question "Delete this chip?" is open. The list decides, so only one is open. */
  asking: boolean
  onAsk: () => void
  onKeep: () => void
  onUnarchive: () => void
  /** Deletes the chip. It throws when the chip may not be deleted. */
  onDelete: () => Promise<void>
  /** Called after the chip has been deleted. */
  onDeleted: () => void
}

/**
 * One archived chip as a slim line: its name, and on the right Unarchive and, when no entry uses
 * the chip, Delete. The actions share the name's line when they fit and wrap under it when they
 * do not; the question that Delete asks takes the full width of the row.
 */
export default function ArchivedChipRow({
  chip,
  deletable,
  disabled,
  asking,
  onAsk,
  onKeep,
  onUnarchive,
  onDelete,
  onDeleted,
}: ArchivedChipRowProps): ReactElement {
  return (
    <Flex
      as="li"
      wrap="wrap"
      align="center"
      columnGap="3"
      borderBottomWidth="1px"
      borderColor="border"
      _last={{ borderBottomWidth: '0' }}
    >
      <Text flex="1 1 8rem" minW="0" color="fg.muted" overflowWrap="anywhere">
        {chip.label}
      </Text>
      {/* The two actions wrap together, so they share a line under a long name and never split. */}
      <Flex
        align="center"
        justify="flex-end"
        wrap="wrap"
        gap="1"
        ml="auto"
        flex={asking ? '1 1 100%' : '0 0 auto'}
      >
        <Button variant="ghost" minH="12" disabled={disabled} onClick={onUnarchive}>
          <LuArchiveRestore aria-hidden="true" />
          Unarchive
          <VisuallyHidden> {chip.label}</VisuallyHidden>
        </Button>
        {deletable ? (
          <Box flex={asking ? '1 1 100%' : '0 0 auto'} pb={asking ? '3' : '0'}>
            <ConfirmedRemove
              buttonLabel="Delete"
              buttonName={`Delete ${chip.label}`}
              groupLabel={`Delete ${chip.label}`}
              question="Delete this chip? This cannot be undone."
              confirmLabel="Yes, delete"
              progressLabel="Deleting…"
              failedMessage="This chip could not be deleted right now. Please try again."
              logMessage="Chip could not be deleted"
              describeError={explainChipError}
              remove={onDelete}
              asking={asking}
              locked={disabled}
              onAsk={onAsk}
              onKeep={onKeep}
              onRemoved={onDeleted}
            />
          </Box>
        ) : null}
      </Flex>
    </Flex>
  )
}
