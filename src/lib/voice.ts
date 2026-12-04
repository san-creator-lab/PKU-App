import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { supabase } from './supabase'

/**
 * Hero Voice Engine (client-keyless & privacy-safe):
 * 1. Pre-recorded static audio clips in `public/audio/voice/` (instant, offline, 0 API cost).
 * 2. Optional live TTS via Supabase Edge Function `hero-voice` (when
 *    `VITE_VOICE_PROVIDER=supabase`), cached in IndexedDB.
 * 3. Automatic fallback to the browser's Dutch Web Speech API (`nl-NL`).
 *
 * ElevenLabs API keys are NEVER stored in the client bundle or localStorage.
 */

const VOICE_ENABLED_KEY = 'hero-fuel-voice'
const ELEVEN_VOICE_STORAGE = 'hero-fuel-elevenlabs-voice-id'
const ELEVEN_MODEL = 'eleven_flash_v2_5'

export interface HeroVoicePreset {
  id: string
  name: string
  tagline: string
  emoji: string
}

/** Native Dutch ElevenLabs voices chosen from the Dutch Voice Library! */
export const HERO_VOICE_PRESETS: HeroVoicePreset[] = [
  {
    id: 'SFlhmoT9q6x81D3fl3dp',
    name: 'Daan (Aanbevolen)',
    tagline: 'Jong, energiek & puur Nederlands — echte Flits-stem!',
    emoji: '⚡',
  },
  {
    id: 'SpRzmdV0YTgetjcWNbpH',
    name: 'Dex',
    tagline: 'Speels, enthousiast & stoere tv-held',
    emoji: '🦸',
  },
  {
    id: 'yO6w2xlECAQRFP6pX7Hw',
    name: 'Ruth',
    tagline: 'Vriendelijke Nederlandse kinderboek-verteller',
    emoji: '📖',
  },
  {
    id: 'T6sdx9oLQ9xfxeKIi6AM',
    name: 'Lucas',
    tagline: 'Diepe, speelse stripboeken-schurk (Dr. Duister)',
    emoji: '🌩️',
  },
]

export const DEFAULT_ELEVEN_VOICE_ID = HERO_VOICE_PRESETS[0].id

/** Dedicated native Dutch voice per story-card character. */
export const STORY_SPEAKER_VOICES = {
  flits: 'SFlhmoT9q6x81D3fl3dp', // Daan
  verteller: 'yO6w2xlECAQRFP6pX7Hw', // Ruth
  dr_duister: 'T6sdx9oLQ9xfxeKIi6AM', // Lucas
} as const

/**
 * Optional map of normalized Dutch lines (or clip IDs) to static pre-recorded
 * MP3 files under `public/audio/voice/`. Populated as story chapters are
 * rendered offline in M1+.
 */
const STATIC_VOICE_CLIPS: Record<string, string> = {}

interface VoiceCacheDB extends DBSchema {
  clips: {
    key: string
    value: {
      key: string
      blob: Blob
      createdAt: number
    }
  }
}

let cacheDbPromise: Promise<IDBPDatabase<VoiceCacheDB>> | null = null
let activeAudio: HTMLAudioElement | null = null
let activeUrl: string | null = null

function getCacheDb(): Promise<IDBPDatabase<VoiceCacheDB>> {
  cacheDbPromise ??= openDB<VoiceCacheDB>('hero-fuel-voice-cache', 1, {
    upgrade(db) {
      db.createObjectStore('clips', { keyPath: 'key' })
    },
  })
  return cacheDbPromise
}

export function getSelectedVoiceId(): string {
  const envVoice = (import.meta.env.VITE_ELEVENLABS_VOICE_ID as string | undefined)?.trim()
  if (typeof window === 'undefined') return envVoice || DEFAULT_ELEVEN_VOICE_ID
  return (
    localStorage.getItem(ELEVEN_VOICE_STORAGE)?.trim() ||
    envVoice ||
    DEFAULT_ELEVEN_VOICE_ID
  )
}

export function setSelectedVoiceId(voiceId: string): void {
  const clean = voiceId.trim()
  if (clean) localStorage.setItem(ELEVEN_VOICE_STORAGE, clean)
}

/** True when server-side live TTS via Supabase Edge Function `hero-voice` is active. */
export function isEdgeVoiceConfigured(): boolean {
  return import.meta.env.VITE_VOICE_PROVIDER === 'supabase' && Boolean(supabase)
}

export function voiceSupported(): boolean {
  if (typeof window === 'undefined') return false
  return 'speechSynthesis' in window || 'Audio' in window
}

export function voiceEnabled(): boolean {
  return voiceSupported() && localStorage.getItem(VOICE_ENABLED_KEY) !== '0'
}

export function setVoiceEnabled(on: boolean): void {
  localStorage.setItem(VOICE_ENABLED_KEY, on ? '1' : '0')
  if (!on) stopSpeaking()
}

/** Normalize comic text & strip emojis so Dutch TTS sounds like a voice actor. */
export function speakableText(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/×\s*(\d+)/g, 'keer $1')
    .replace(/\+\s*(\d+)/g, 'plus $1')
    .replace(/\bLvl\b/gi, 'level')
    .replace(/\s+/g, ' ')
    .trim()
}

async function synthesizeViaEdge(cleanText: string, voiceId: string): Promise<Blob | null> {
  if (!isEdgeVoiceConfigured() || !supabase) return null
  const cacheKey = `${ELEVEN_MODEL}:${voiceId}:${cleanText.toLowerCase()}`

  // 1. Check IndexedDB cache first (instant + 0 credits)
  try {
    const db = await getCacheDb()
    const cached = await db.get('clips', cacheKey)
    if (cached?.blob && cached.blob.size > 100) {
      return cached.blob
    }
  } catch {
    // Cache unavailable — proceed to Edge Function
  }

  // 2. Call Supabase Edge Function `hero-voice` (server-side secret only)
  let audioBlob: Blob | null = null
  try {
    const { data, error } = await supabase.functions.invoke('hero-voice', {
      body: { text: cleanText, voice_id: voiceId },
    })
    if (!error && data instanceof Blob && data.size > 100) {
      audioBlob = data
    }
  } catch {
    return null
  }

  // 3. Persist in IndexedDB cache for instant replay
  if (audioBlob) {
    try {
      const db = await getCacheDb()
      await db.put('clips', {
        key: cacheKey,
        blob: audioBlob,
        createdAt: Date.now(),
      })
    } catch {
      // Ignore quota errors
    }
  }

  return audioBlob
}

function playUrl(url: string, revokeOnEnd: boolean): Promise<void> {
  stopSpeaking()
  return new Promise((resolve, reject) => {
    const audio = new Audio(url)
    activeAudio = audio
    activeUrl = revokeOnEnd ? url : null
    const cleanup = () => {
      if (activeAudio === audio) {
        if (revokeOnEnd && activeUrl === url) {
          URL.revokeObjectURL(url)
          activeUrl = null
        }
        activeAudio = null
      }
    }
    audio.onended = () => {
      cleanup()
      resolve()
    }
    audio.onerror = (err) => {
      cleanup()
      reject(err)
    }
    audio.play().catch((err) => {
      cleanup()
      reject(err)
    })
  })
}

function playBlob(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob)
  return playUrl(url, true)
}

function dutchBrowserVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => v.lang === 'nl-NL') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('nl'))
  )
}

function speakWithBrowser(cleanText: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(cleanText)
    utter.lang = 'nl-NL'
    const voice = dutchBrowserVoice()
    if (voice) utter.voice = voice
    utter.rate = 1.02
    utter.pitch = 1.2
    synth.speak(utter)
  } catch {
    // voice is garnish
  }
}

/**
 * Speak a hero line out loud:
 * 1) Static pre-recorded clip (if present in `STATIC_VOICE_CLIPS`),
 * 2) Supabase Edge Function `hero-voice` (when configured),
 * 3) Browser Dutch Web Speech (`nl-NL`) fallback.
 */
export function speak(text: string, overrideVoiceId?: string): void {
  if (!voiceEnabled()) return
  const clean = speakableText(text)
  if (!clean) return

  stopSpeaking()

  const staticRelPath = STATIC_VOICE_CLIPS[clean.toLowerCase()]
  if (staticRelPath) {
    const base = import.meta.env.BASE_URL || '/'
    void playUrl(`${base}${staticRelPath}`, false).catch(() => {
      speakWithBrowser(clean)
    })
    return
  }

  if (isEdgeVoiceConfigured()) {
    const voiceId = overrideVoiceId ?? getSelectedVoiceId()
    void synthesizeViaEdge(clean, voiceId)
      .then((blob) => {
        if (blob) return playBlob(blob)
        speakWithBrowser(clean)
      })
      .catch(() => {
        speakWithBrowser(clean)
      })
    return
  }

  speakWithBrowser(clean)
}

/** Test the configured voice (Edge Function if active, else Dutch Web Speech). */
export async function testHeroVoice(
  sampleText: string,
  voiceId?: string,
): Promise<'edge' | 'browser'> {
  const clean = speakableText(sampleText)
  if (isEdgeVoiceConfigured()) {
    const blob = await synthesizeViaEdge(clean, voiceId ?? getSelectedVoiceId())
    if (blob) {
      await playBlob(blob)
      return 'edge'
    }
  }
  speakWithBrowser(clean)
  return 'browser'
}

export function stopSpeaking(): void {
  try {
    if (activeAudio) {
      activeAudio.pause()
      activeAudio = null
    }
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl)
      activeUrl = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  } catch {
    // ignore
  }
}
