/**
 * Tiny haptics helper. Uses the Vibration API where it exists (Android
 * Chrome); iOS Safari has no vibration support, so this silently no-ops
 * there. Follows the sound setting so a "quiet" app is quiet everywhere.
 */
import { soundEnabled } from './sfx'

type Pattern = number | number[]

export const HAPTIC = {
  tap: 12,
  success: [18, 40, 28],
  big: [30, 60, 30, 60, 80],
} satisfies Record<string, Pattern>

export function buzz(pattern: Pattern = HAPTIC.tap): void {
  if (!soundEnabled()) return
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern)
    }
  } catch {
    // haptics are garnish, never an error
  }
}
