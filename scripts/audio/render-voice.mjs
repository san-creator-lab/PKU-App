/**
 * Offline ElevenLabs Dutch voice renderer for Season 1 story cards.
 * Uses dedicated native Dutch voices per speaker:
 * - flits:      Daan  (SFlhmoT9q6x81D3fl3dp)
 * - verteller:  Ruth  (yO6w2xlECAQRFP6pX7Hw)
 * - dr_duister: Lucas (T6sdx9oLQ9xfxeKIi6AM)
 *
 * Requires local ELEVENLABS_API_KEY (non-VITE_).
 */
import fs from 'node:fs'
import path from 'node:path'

const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
if (!apiKey) {
  console.log('ELEVENLABS_API_KEY not set — skipping offline voice render (Dutch Web Speech fallback stays active).')
  process.exit(0)
}

const SPEAKER_VOICES = {
  flits: process.env.ELEVENLABS_VOICE_FLITS?.trim() || 'SFlhmoT9q6x81D3fl3dp',
  verteller: process.env.ELEVENLABS_VOICE_VERTELLER?.trim() || 'yO6w2xlECAQRFP6pX7Hw',
  dr_duister: process.env.ELEVENLABS_VOICE_DUISTER?.trim() || 'T6sdx9oLQ9xfxeKIi6AM',
}

const season = JSON.parse(fs.readFileSync(path.resolve('src/game/content/season-1.json'), 'utf8'))
const outDir = path.resolve('public/audio/voice')
fs.mkdirSync(outDir, { recursive: true })

for (const chapter of season.chapters) {
  for (const level of chapter.levels) {
    for (let i = 0; i < level.storyCard.lines.length; i++) {
      const line = level.storyCard.lines[i]
      const voiceId = SPEAKER_VOICES[line.speaker] ?? SPEAKER_VOICES.flits
      const file = `${level.id}-line-${i + 1}.mp3`
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({
            text: line.text,
            model_id: 'eleven_flash_v2_5',
            language_code: 'nl',
          }),
        },
      )
      if (!res.ok) {
        console.error(`Failed ${file}: HTTP ${res.status}`)
        continue
      }
      const buf = Buffer.from(await res.arrayBuffer())
      fs.writeFileSync(path.join(outDir, file), buf)
      console.log(`Rendered public/audio/voice/${file} (${line.speaker})`)
    }
  }
}
