/**
 * Offline ElevenLabs SFX generator for Hero Fuel M1 (10 core comic SFX).
 * Uses local ELEVENLABS_API_KEY (never bundled in client builds).
 */
import fs from 'node:fs'
import path from 'node:path'

const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
if (!apiKey) {
  console.log('ELEVENLABS_API_KEY not set — skipping offline SFX render (Web Audio SFX fallback stays active).')
  process.exit(0)
}

const outDir = path.resolve('public/audio/sfx')
fs.mkdirSync(outDir, { recursive: true })

const CLIPS = [
  ['jump.mp3', 'Crisp playful cartoon superhero jump boing, short 0.4s'],
  ['double-jump.mp3', 'Energetic turbo boots air boost whoosh with electric zap, 0.5s'],
  ['land.mp3', 'Soft comic superhero boot landing thud, 0.3s'],
  ['gutter-jump.mp3', 'Comic book page whoosh with sparkling power chime, 0.6s'],
  ['spark.mp3', 'Bright electric spark coin pickup ping, 0.3s'],
  ['bolt.mp3', 'Heroic lightning bolt treasure fanfare chime, 0.7s'],
  ['super-power.mp3', 'Superhero electric dash burst whoosh and crackle, 0.8s'],
  ['bot-hit.mp3', 'Playful cartoon robot short-circuit bonk, non-scary, 0.5s'],
  ['lamp-on.mp3', 'Big streetlamp power-up hum turning on with bright electric chime, 1.2s'],
  ['applause.mp3', 'Cheerful cartoon crowd cheer and applause burst, 1.5s'],
]

for (const [file, prompt] of CLIPS) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: prompt, duration_seconds: 1.0, prompt_influence: 0.4 }),
  })
  if (!res.ok) {
    console.error(`Failed ${file}: HTTP ${res.status}`)
    continue
  }
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(path.join(outDir, file), buf)
  console.log(`Rendered public/audio/sfx/${file}`)
}
