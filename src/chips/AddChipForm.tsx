import { Box, Button, chakra, Flex, Text } from '@chakra-ui/react'
import { type ReactElement, type SubmitEvent, useEffect, useId, useRef, useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import { chipErrorMessage, MAX_CHIPS_PER_LIST } from './rules'

type AddChipFormProps = {
  /** What the list holds, in one word, for example "exercise". */
  noun: string
  /** Whether the list already holds as many chips as it can. */
  full: boolean
  /** Switches the form off, for example while another change is being saved. */
  disabled: boolean
  /** Adds a chip with this name. It throws when the name or the list breaks a rule. */
  onAdd: (label: string) => Promise<void>
}

/** A field and an Add button under a list. A refused name is explained and stays in the field. */
export default function AddChipForm({
  noun,
  full,
  disabled,
  onAdd,
}: AddChipFormProps): ReactElement {
  const id = useId()
  const inputId = `${id}-label`
  const errorId = `${id}-error`
  const [label, setLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const refocus = useRef(false)

  // The field is switched off while a chip is being added, so focus returns to it afterwards,
  // ready for the next name.
  useEffect(() => {
    if (refocus.current && !saving && !disabled) {
      refocus.current = false
      inputRef.current?.focus()
    }
  }, [saving, disabled])

  async function add(): Promise<void> {
    if (saving || disabled || full) {
      return
    }

    setSaving(true)
    setError(null)

    try {
      await onAdd(label)
      setLabel('')
      refocus.current = true
    } catch (failure) {
      setError(chipErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault()
    void add()
  }

  return (
    <chakra.form onSubmit={handleSubmit}>
      <Flex direction="column" gap="2">
        <chakra.label htmlFor={inputId} fontWeight="semibold">
          New {noun}
        </chakra.label>
        <Flex gap="3" wrap="wrap">
          <chakra.input
            id={inputId}
            ref={inputRef}
            type="text"
            autoComplete="off"
            value={label}
            disabled={disabled || full || saving}
            onChange={(event) => {
              setLabel(event.target.value)
            }}
            aria-describedby={error ? errorId : undefined}
            aria-invalid={error ? true : undefined}
            flex="1 1 10rem"
            minW="0"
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
          <Button type="submit" size="lg" minH="12" disabled={disabled || full || saving}>
            <LuPlus aria-hidden="true" />
            Add
          </Button>
        </Flex>
        {error ? (
          <Box id={errorId} role="alert" bg="bg.error" color="fg.error" borderRadius="lg" p="3">
            {error}
          </Box>
        ) : null}
        {full ? (
          <Text fontSize="sm" color="fg.muted">
            This list is full: it can hold at most {MAX_CHIPS_PER_LIST} chips, archived ones
            included.
          </Text>
        ) : null}
      </Flex>
    </chakra.form>
  )
}
