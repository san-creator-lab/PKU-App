/**
 * Offline ElevenLabs Dutch voice renderer for Season 1 story cards.
 * Reads `src/game/content/season-1.json` and renders fixed lines with Charlie
 * into `public/audio/voice/`. Requires local ELEVENLABS_API_KEY (non-VITE_).
 */
import fs from 'node:fs'
import path from 'node:path'

const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
if (!apiKey) {
  console.log('ELEVENLABS_API_KEY not set — skipping offline voice render (Dutch Web Speech fallback stays active).')
  process.exit(0)
}

const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || 'IKne3meq5aSn9XLyUdCD'
const season = JSON.parse(fs.readFileSync(path.resolve('src/game/content/season-1.json'), 'utf8'))
const outDir = path.resolve('public/audio/voice')
fs.mkdirSync(outDir, { recursive: true })

for (const chapter of season.chapters) {
  for (const level of chapter.levels) {
    for (let i = 0; i < level.storyCard.lines.length; i++) {
      const line = level.storyCard.lines[i]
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
      console.log(`Rendered public/audio/voice/${file}`)
    }
  }
}
