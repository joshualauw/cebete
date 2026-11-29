import { chakra, Flex } from '@chakra-ui/react'
import { type ReactElement, useId } from 'react'

import { type Activity, activities, activityLabel } from './activities'

type ActivityPickerProps = {
  /** The activity chosen so far, if any. */
  selected: Activity | undefined
  /** Called when the user taps an activity. */
  onSelect: (activity: Activity) => void
  /** Switches every choice off, for example when the entry being edited is gone. */
  disabled?: boolean
}

/**
 * Pick the one thing the user did. Built on real radio buttons, so it works with a keyboard and
 * with screen readers, and each choice is a comfortably large touch target. Nothing is chosen
 * until the user chooses.
 */
export default function ActivityPicker({
  selected,
  onSelect,
  disabled = false,
}: ActivityPickerProps): ReactElement {
  const name = useId()

  return (
    <chakra.fieldset border="0" m="0" p="0" minW="0">
      <chakra.legend mb="3" fontWeight="semibold">
        What did you do?
      </chakra.legend>
      <Flex wrap="wrap" gap="2">
        {activities.map((activity) => (
          <chakra.label key={activity} position="relative" display="inline-flex">
            {/* The real radio button sits invisibly over its chip, so a tap anywhere on it hits it. */}
            <chakra.input
              className="peer"
              type="radio"
              name={name}
              value={activity}
              checked={selected === activity}
              disabled={disabled}
              onChange={() => {
                onSelect(activity)
              }}
              position="absolute"
              inset="0"
              m="0"
              width="full"
              height="full"
              opacity="0"
              cursor="pointer"
              _disabled={{ cursor: 'not-allowed' }}
            />
            <chakra.span
              display="inline-flex"
              alignItems="center"
              justifyContent="center"
              minH="12"
              px="4"
              borderWidth="1px"
              borderColor="border.emphasized"
              borderRadius="full"
              bg="bg"
              color="fg"
              fontWeight="medium"
              _peerChecked={{
                bg: 'colorPalette.subtle',
                borderColor: 'colorPalette.solid',
                color: 'colorPalette.fg',
                fontWeight: 'bold',
              }}
              _peerDisabled={{ opacity: 0.45 }}
              _peerFocusVisible={{
                outline: '2px solid',
                outlineColor: 'colorPalette.focusRing',
                outlineOffset: '2px',
              }}
            >
              {activityLabel(activity)}
            </chakra.span>
          </chakra.label>
        ))}
      </Flex>
    </chakra.fieldset>
  )
}
