import { chakra } from '@chakra-ui/react'
import type { ReactElement } from 'react'

type TickProps = {
  readonly checked: boolean
  readonly disabled?: boolean
  readonly label: string
  readonly onChange: (checked: boolean) => void
}

/** A real checkbox with its label, as large to tap as the other controls. */
export default function Tick({
  checked,
  disabled = false,
  label,
  onChange,
}: TickProps): ReactElement {
  return (
    <chakra.label display="flex" alignItems="center" gap="3" minH="12" cursor="pointer">
      <chakra.input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.checked)
        }}
        width="5"
        height="5"
        flexShrink="0"
        accentColor="colorPalette.solid"
      />
      <span>{label}</span>
    </chakra.label>
  )
}
