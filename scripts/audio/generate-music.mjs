/**
 * Offline ElevenLabs Music generator for Hero Fuel (M1).
 * Reads ELEVENLABS_API_KEY from local `.env` (NEVER prefixed with VITE_).
 * Outputs static tracks into `public/audio/music/`.
 */
import fs from 'node:fs'
import path from 'node:path'

const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
if (!apiKey) {
  console.log('ELEVENLABS_API_KEY not set — skipping offline music render (Web Audio motif fallback stays active).')
  process.exit(0)
}

const outDir = path.resolve('public/audio/music')
fs.mkdirSync(outDir, { recursive: true })

const TRACKS = [
  {
    file: 'ch1-level.mp3',
    prompt: 'Upbeat heroic 8-year-old superhero comic-book platformer loop, 125 bpm, catchy 4-note synth-brass melody, clean playful bass, loopable, no vocals',
    durationSeconds: 30,
  },
  {
    file: 'victory-stinger.mp3',
    prompt: 'Short triumphant superhero comic-book victory fanfare stinger, bright brass and electric chime, 4 seconds, no vocals',
    durationSeconds: 4,
  },
]

for (const track of TRACKS) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: track.prompt,
      duration_seconds: track.durationSeconds,
      prompt_influence: 0.45,
    }),
  })
  if (!res.ok) {
    console.error(`Failed ${track.file}: HTTP ${res.status}`)
    continue
  }
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(path.join(outDir, track.file), buf)
  console.log(`Rendered public/audio/music/${track.file} (${buf.length} bytes)`)
}
