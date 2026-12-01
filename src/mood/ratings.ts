import type { ChipId } from '@/chips/types'

import { type EmotionRating, INTENSITY_DEFAULT, MAX_EMOTIONS } from './types'

/**
 * Chooses an emotion, or removes it if it is already chosen. A new emotion starts at the default
 * rating and a removed one loses its rating. Once the most emotions are chosen, no more are added.
 */
export function toggleEmotionRating(
  current: readonly EmotionRating[],
  emotion: ChipId,
): readonly EmotionRating[] {
  if (current.some((rating) => rating.emotion === emotion)) {
    return current.filter((rating) => rating.emotion !== emotion)
  }

  if (current.length >= MAX_EMOTIONS) {
    return current
  }

  return [...current, { emotion, intensity: INTENSITY_DEFAULT }]
}

/** Gives one chosen emotion a new rating and leaves the others as they are. */
export function rateEmotion(
  current: readonly EmotionRating[],
  emotion: ChipId,
  intensity: number,
): readonly EmotionRating[] {
  return current.map((rating) => (rating.emotion === emotion ? { ...rating, intensity } : rating))
}
