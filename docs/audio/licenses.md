# Audio Licenses & Production Notes — Hero Fuel

- **Web Audio synth fallback (`src/lib/audio.ts` & `src/lib/sfx.ts`):** 100% original procedural synthesis owned by Hero Fuel.
- **ElevenLabs offline scripts (`scripts/audio/*.mjs`):**
  - Scripts run locally using `ELEVENLABS_API_KEY` (never bundled in client builds; `VITE_ELEVENLABS_API_KEY` fails `vite build`).
  - Before any commercial or Phase 2 (PKU-vereniging) distribution of ElevenLabs-generated music, SFX, or voice files, verify that the generating ElevenLabs account is on a paid plan with commercial/transferable rights per ElevenLabs Terms of Service.
  - All generated static assets live in `public/audio/{music,sfx,voice}/` at `-16 LUFS` target loudness.
