import { useEffect, useState } from 'react'

/**
 * Current time that keeps ticking while a screen stays open. A tablet on the
 * kitchen counter shows Basis for hours, so "Nu aan de beurt" and the day
 * itself must roll over without a reload. Refreshes immediately when the app
 * becomes visible again (iPadOS pauses timers in the background).
 */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = window.setInterval(tick, intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return now
}
