# Hero Fuel

Mobile-first PWA that combines a daily PKU fuel diary (strict 8.0 g/day protein budget, 2×/day amino acid "Superdrankje") with an original superhero comic-book game (*Flits en de Stroom van Bliksemstad*), shared in real time between the child ("Hero") and parents ("Sidekicks"). Superhero game UX, not a medical tool.

## Stack

- **Frontend:** React 18 + Vite 5 + TypeScript, Tailwind CSS 3, Framer Motion, React Router 6, Zustand, Recharts
- **Stripgame (M1+):** Phaser 3 lazy-loaded exclusively under `src/game/**` on route `/strip` (zero KB impact on the diary/home screens). Phaser never imports `useAppStore` or `backend`; outcomes pass through a typed event bridge to `StripGameScreen.tsx`.
- **Backend:** Supabase (Auth, Postgres, Realtime, Storage, Edge Functions) behind a `Backend` adapter (`src/lib/backend/`). A keyless local-first `LocalBackend` (IndexedDB + BroadcastChannel) runs automatically when no Supabase env keys are set.
- **OCR:** `OcrProvider` interface (`src/lib/ocr/`). Default: Tesseract.js, fully client-side with bundled language data (offline, keyless). Optional: Supabase Edge Function `ocr-label` (Anthropic Messages API).
- **Audio & Voice:** Pre-recorded static audio in `public/audio/` (offline-first), optional live TTS via Supabase Edge Function `hero-voice`, with Dutch Web Speech (`nl-NL`) fallback.
- **PWA:** vite-plugin-pwa (autoUpdate) + IndexedDB offline outbox with last-write-wins sync.

## Commands

- `npm run dev` — start the dev server (http://localhost:5173)
- `npm run build` — typecheck + production build (fails if `VITE_ELEVENLABS_API_KEY` is set)
- `npm run lint` — ESLint over `src`, `scripts`, and `supabase/functions`
- `npm test` — Vitest unit tests (`src/**/__tests__/**/*.test.ts`)
- `node scripts/verify-game.mjs` — Playwright end-to-end gamification smoke test (390×844)
- `npm run db:test` — apply all migrations to local Postgres under a Supabase-compatible harness and run the RLS proof
- `npx supabase db push` — push migrations to the linked hosted project (see README for linking)
- `npm run icons` — regenerate PWA PNG icons from the SVG source (Playwright)

## Non-Negotiable Conventions

1. **Fair Logstreak (never reward eating less):** A day counts for the child's Logstreak when `>= 3` eating moments are logged AND the daily Superdrankje target is reached, OR when a parent signs off the day in HQ (`isCompleteLogDay` in `src/lib/gamification.ts`). Going over the protein budget NEVER breaks the streak or penalizes the child in-game. Parents keep a separate medical "groene dagen" stat in HQ.
2. **Food is never the enemy:** Game obstacles and villains are strictly neutral (Kortsluit-bots, storm clouds, Dr. Duister, meteors) — never "bad foods".
3. **Child vs. Parent language:** Child-facing UI NEVER shows grams or the word "eiwit" — it says "brandstof". Parent-facing Sidekick HQ screens show grams, "eiwit", and mg Phe. UI copy is Dutch (informal "jij/je", max ~8 words/line for the child); code, comments, and commit messages are English.
4. **Never block play on health data:** The child can always play levels even with 0 logs today (just with fewer power-up cards).
5. **Single celebration per log:** Completed daily missions auto-claim inside `addEntry`. `AppShell` enforces a central modal queue (max 1 modal at a time: reward → level-up → new badge card), and `GameToastStack` stays hidden while a modal is open.
6. **Stripheld theme & accessibility:** Tokens live in `tailwind.config.js`: ink `#141414`, paper `#FFF8DC`, comic-yellow `#FFD60A`, comic-red `#E62E2D`, comic-blue `#00A8E8`, comic-green `#2ECC71`, comic-purple `#8B5CF6`, dark cowl `#1D243B`. Mobile-first at 390×844, touch targets `>= 48px`, `prefers-reduced-motion` respected, contrast `>= 4.5:1`, NEVER yellow icons on yellow backgrounds (use outlined SVGs from `src/components/ComicIcons.tsx`).
7. **Visual assets:** Custom comic-book art (WebP `@2x`/`@3x` & per-chapter texture atlases) loaded via an asset manifest (`<Art name="..." />`), with crisp SVG fallbacks. No Marvel/DC/Nintendo look-alikes, no text baked into art assets, transferable license.
8. **Security & privacy:** No external analytics, no new PII. Secrets ONLY via server-side Supabase secrets or local non-`VITE_` `.env` for offline build scripts. `VITE_ELEVENLABS_API_KEY` is hard-blocked in `vite.config.ts`.
9. **State & persistence:** All hero rewards (XP, coins, tokens, gear) go through `applyHeroDelta` in `useAppStore` (one profile write per action). Schema changes only via SQL migrations in `supabase/migrations/` with `family_id` RLS on every table.
