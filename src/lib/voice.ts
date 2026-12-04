import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { supabase } from './supabase'

/**
 * Hero Voice Engine:
 * 1. ElevenLabs (`eleven_flash_v2_5`, native Dutch `language_code: 'nl'`) with
 *    curated upbeat comic-hero voices (default: **Charlie** — energetic young
 *    hero!) + IndexedDB MP3 caching so repeated lines play instantaneously,
 *    work offline, and spend zero extra ElevenLabs credits.
 * 2. Supports BOTH a Supabase Edge Function (`hero-voice`, server-side secret)
 *    and a device-local ElevenLabs API key (configured by parents in Settings,
 *    never committed to Git).
 * 3. Automatically falls back to the browser's Dutch Web Speech API when no
 *    ElevenLabs key is configured or when offline on an uncached phrase.
 */

const VOICE_ENABLED_KEY = 'hero-fuel-voice'
const ELEVEN_KEY_STORAGE = 'hero-fuel-elevenlabs-key'
const ELEVEN_VOICE_STORAGE = 'hero-fuel-elevenlabs-voice-id'

const ELEVEN_MODEL = 'eleven_flash_v2_5'

export interface HeroVoicePreset {
  id: string
  name: string
  tagline: string
  emoji: string
}

/** Curated ElevenLabs voices that fit an upbeat 8-year-old superhero comic! */
export const HERO_VOICE_PRESETS: HeroVoicePreset[] = [
  {
    id: 'IKne3meq5aSn9XLyUdCD',
    name: 'Charlie (Aanbevolen)',
    tagline: 'Jong, energiek & enthousiast — echte stripheld-buddy!',
    emoji: '⚡',
  },
  {
    id: 'TX3LPaxmHKxFdv7VOQHJ',
    name: 'Liam',
    tagline: 'Vriendelijke, heldere jonge heldenstem',
    emoji: '🦸',
  },
  {
    id: 'N2lVS1w4EtoT3dr4eOWO',
    name: 'Callum',
    tagline: 'Stoere cartoon-actieheld met karakter',
    emoji: '💥',
  },
  {
    id: 'cgSgspJ2msm6clMCkdW9',
    name: 'Jessica',
    tagline: 'Supervrolijke, speelse tekenfilmstem',
    emoji: '🌟',
  },
]

export const DEFAULT_ELEVEN_VOICE_ID = HERO_VOICE_PRESETS[0].id

export interface AccountVoice {
  voice_id: string
  name: string
  category?: string
}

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

export function getElevenLabsKey(): string {
  const envKey = (import.meta.env.VITE_ELEVENLABS_API_KEY as string | undefined)?.trim()
  if (envKey) return envKey
  if (typeof window === 'undefined') return ''
  return (localStorage.getItem(ELEVEN_KEY_STORAGE) ?? '').trim()
}

export function setElevenLabsKey(key: string): void {
  const clean = key.trim()
  if (clean) localStorage.setItem(ELEVEN_KEY_STORAGE, clean)
  else localStorage.removeItem(ELEVEN_KEY_STORAGE)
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

export function isElevenLabsConfigured(): boolean {
  const useEdge = import.meta.env.VITE_VOICE_PROVIDER === 'supabase' && Boolean(supabase)
  return useEdge || getElevenLabsKey().length > 10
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

/** Fetch the user's own voices from ElevenLabs (including Dutch Voice Library additions). */
export async function fetchElevenLabsVoices(apiKey?: string): Promise<AccountVoice[]> {
  const key = (apiKey ?? getElevenLabsKey()).trim()
  if (!key) return []
  const res = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': key },
  })
  if (!res.ok) throw new Error(`elevenlabs_voices_${res.status}`)
  const data = (await res.json()) as { voices?: AccountVoice[] }
  return (data.voices ?? []).map((v) => ({
    voice_id: v.voice_id,
    name: v.name,
    category: v.category,
  }))
}

async function synthesizeElevenLabs(cleanText: string, voiceId: string): Promise<Blob | null> {
  const cacheKey = `${ELEVEN_MODEL}:${voiceId}:${cleanText.toLowerCase()}`

  // 1. Check IndexedDB cache first (instant + 0 credits!)
  try {
    const db = await getCacheDb()
    const cached = await db.get('clips', cacheKey)
    if (cached?.blob && cached.blob.size > 100) {
      return cached.blob
    }
  } catch {
    // Cache unavailable — proceed to network
  }

  let audioBlob: Blob | null = null

  // 2a. Optional Supabase Edge Function (`VITE_VOICE_PROVIDER=supabase`)
  if (import.meta.env.VITE_VOICE_PROVIDER === 'supabase' && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('hero-voice', {
        body: { text: cleanText, voice_id: voiceId },
      })
      if (!error && data instanceof Blob && data.size > 100) {
        audioBlob = data
      }
    } catch {
      // Fall through
    }
  }

  // 2b. Direct ElevenLabs API with device-local or .env key
  if (!audioBlob) {
    const apiKey = getElevenLabsKey()
    if (!apiKey) return null

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
        voiceId,
      )}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: ELEVEN_MODEL,
          language_code: 'nl',
          voice_settings: {
            stability: 0.38,
            similarity_boost: 0.82,
            style: 0.55,
            use_speaker_boost: true,
          },
        }),
      },
    )
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size > 100) audioBlob = blob
  }

  // 3. Persist in IndexedDB cache for instant replay next time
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

function playBlob(blob: Blob): Promise<void> {
  stopSpeaking()
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    activeAudio = audio
    activeUrl = url
    const cleanup = () => {
      if (activeUrl === url) {
        URL.revokeObjectURL(url)
        activeUrl = null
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
 * Speak a hero line out loud: uses ElevenLabs (Charlie or chosen voice) when
 * configured, with automatic fallback to browser Dutch Web Speech.
 */
export function speak(text: string, overrideVoiceId?: string): void {
  if (!voiceEnabled()) return
  const clean = speakableText(text)
  if (!clean) return

  stopSpeaking()

  if (isElevenLabsConfigured()) {
    const voiceId = overrideVoiceId ?? getSelectedVoiceId()
    void synthesizeElevenLabs(clean, voiceId)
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

/** Test ElevenLabs directly and return true if ElevenLabs audio played (for Settings UI). */
export async function testElevenLabsVoice(
  sampleText: string,
  voiceId?: string,
): Promise<boolean> {
  const clean = speakableText(sampleText)
  const blob = await synthesizeElevenLabs(clean, voiceId ?? getSelectedVoiceId())
  if (!blob) return false
  await playBlob(blob)
  return true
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
