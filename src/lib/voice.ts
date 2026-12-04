/**
 * Read-aloud voice for the hero (Web Speech API, fully on-device, no keys).
 * An 8-year-old reads slowly; the hero simply says his lines out loud.
 * Toggle lives in Settings → "Voorleesstem". Never throws.
 */

const VOICE_KEY = 'hero-fuel-voice'

export function voiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function voiceEnabled(): boolean {
  return voiceSupported() && localStorage.getItem(VOICE_KEY) !== '0'
}

export function setVoiceEnabled(on: boolean): void {
  localStorage.setItem(VOICE_KEY, on ? '1' : '0')
  if (!on) stopSpeaking()
}

/** Strip emoji and symbols so the voice doesn't read "rocket" out loud. */
export function speakableText(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function dutchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => v.lang === 'nl-NL') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('nl'))
  )
}

export function speak(text: string): void {
  if (!voiceEnabled()) return
  const clean = speakableText(text)
  if (!clean) return
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(clean)
    utter.lang = 'nl-NL'
    const voice = dutchVoice()
    if (voice) utter.voice = voice
    utter.rate = 1.0
    utter.pitch = 1.25 // a bit brighter: hero voice, not a news anchor
    synth.speak(utter)
  } catch {
    // voice is garnish
  }
}

export function stopSpeaking(): void {
  try {
    if (voiceSupported()) window.speechSynthesis.cancel()
  } catch {
    // ignore
  }
}
