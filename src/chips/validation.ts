import { type Chip, isChipList } from './types'

/**
 * Tells whether something read back from storage or from a backup file is a complete chip.
 * Anything else, such as a damaged row, is left out instead of breaking a list.
 */
export function isChip(value: unknown): value is Chip {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return (
    'id' in value &&
    typeof value.id === 'string' &&
    value.id.trim() !== '' &&
    'list' in value &&
    isChipList(value.list) &&
    'label' in value &&
    typeof value.label === 'string' &&
    value.label.trim() !== '' &&
    'position' in value &&
    typeof value.position === 'number' &&
    Number.isFinite(value.position) &&
    'hidden' in value &&
    typeof value.hidden === 'boolean'
  )
}
