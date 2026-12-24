import { useEffect, useRef } from 'react'
import { dueAlert, parseAlertPrefs, type AlertLog, type AlertPrefs } from '@/lib/alerts'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { heroProfileOf, useAppStore } from './useAppStore'

/**
 * Device-local alerts (no push server): the rules of `lib/alerts.ts` run
 * while the app is open. Shows a system notification when the device allows
 * it, and a banner in the app otherwise.
 */

const PREFS_KEY = 'hero-fuel-alert-prefs'
const LOG_KEY = 'hero-fuel-alert-log'

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function getAlertPrefs(): AlertPrefs {
  return parseAlertPrefs(read(PREFS_KEY))
}

export function setAlertPrefs(prefs: AlertPrefs): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

function getLog(today: string): AlertLog {
  const log = read(LOG_KEY) as AlertLog | null
  return log?.date === today && Array.isArray(log.sent) ? log : { date: today, sent: [] }
}

export type AlertPermission = NotificationPermission | 'unsupported'

export function alertPermission(): AlertPermission {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

/** Must be called from a tap: browsers ignore the question otherwise. */
export async function askAlertPermission(): Promise<AlertPermission> {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/** Returns how it was shown. */
export async function showAlert(title: string, body: string, tag: string): Promise<'system' | 'banner'> {
  if (alertPermission() === 'granted') {
    const options = { body, tag, icon: `${import.meta.env.BASE_URL}pwa-192x192.png`, lang: 'nl' }
    try {
      // Android only accepts notifications through the service worker.
      const worker = await navigator.serviceWorker?.getRegistration()
      if (worker) await worker.showNotification(title, options)
      else new Notification(title, options)
      return 'system'
    } catch {
      // Some webviews throw: the banner below always works.
    }
  }
  useAppStore.getState().pushToast({ icon: 'bolt', title, subtitle: body, tone: 'gold' })
  return 'banner'
}

/** Quiet moment after opening the app or saving a log before anything goes off. */
const SETTLE_MS = 8_000
const EVERY_MS = 60_000

export function useAlerts() {
  const entries = useAppStore((s) => s.entries)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const busy = useRef(false)

  useEffect(() => {
    async function check() {
      const state = useAppStore.getState()
      const me = state.myProfile
      const hero = heroProfileOf(state)
      if (!me || !hero || busy.current) return
      const today = todayISO()
      const log = getLog(today)
      const alert = dueAlert({
        prefs: getAlertPrefs(),
        role: me.role,
        heroName: hero.display_name,
        limit: Number(hero.daily_protein_limit),
        entries: state.entries,
        gear: parseGear(hero),
        today,
        now: new Date(),
        log,
      })
      if (!alert) return
      busy.current = true
      try {
        // Write first: a second tab or a crash must never repeat an alert.
        localStorage.setItem(LOG_KEY, JSON.stringify({ date: today, sent: [...log.sent, alert.id] }))
        await showAlert(alert.title, alert.body, alert.id)
      } finally {
        busy.current = false
      }
    }

    const first = window.setTimeout(() => void check(), SETTLE_MS)
    const loop = window.setInterval(() => void check(), EVERY_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(loop)
    }
  }, [entries, familyProfiles])
}
