import { Button, Container, Heading, Stack, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import MovementForm from '@/movement/MovementForm'
import MovementList from '@/movement/MovementList'
import RoutineSwitcher from '@/navigation/RoutineSwitcher'
import { useEntryFocusRequest } from '@/navigation/useEntryFocusRequest'

export default function MovementScreen(): ReactElement {
  const focusEntryId = useEntryFocusRequest()
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const wasAdding = useRef(false)

  // When the form closes, give focus back to the button that opened it.
  useEffect(() => {
    if (wasAdding.current && !adding) {
      addButtonRef.current?.focus()
    }
    wasAdding.current = adding
  }, [adding])

  return (
    <Container maxW="lg" px="6" py="10">
      <Stack gap="6">
        <RoutineSwitcher />
        <Heading as="h1" size="2xl" color="colorPalette.fg">
          Movement
        </Heading>
        <VisuallyHidden role="status">{announcement}</VisuallyHidden>
        {adding ? (
          <MovementForm
            onSaved={() => {
              setAnnouncement('Entry added.')
            }}
            onDone={() => {
              setAdding(false)
            }}
          />
        ) : (
          <Button
            ref={addButtonRef}
            size="lg"
            minH="12"
            width="full"
            disabled={busy}
            onClick={() => {
              setAnnouncement('')
              setAdding(true)
            }}
          >
            <LuPlus aria-hidden="true" />
            Add entry
          </Button>
        )}
        <MovementList
          locked={adding}
          onBusyChange={setBusy}
          onAnnounce={setAnnouncement}
          focusEntryId={focusEntryId}
        />
      </Stack>
    </Container>
  )
}
