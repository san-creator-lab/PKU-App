# Hero Fuel

PWA for tablet (1194×834) and phone (390×844) that combines a daily PKU fuel diary (strict 8.0 g/day protein budget, 2×/day amino acid "Superdrankje") with original superhero games (the 3D flight game *Bliksemvlucht* and the comic adventure *Flits en de Stroom van Bliksemstad*), shared in real time between the child ("Hero") and parents ("Sidekicks"). Superhero game UX, not a medical tool.

## Stack

- **Frontend:** React 18 + Vite 5 + TypeScript, Tailwind CSS 3, Framer Motion, React Router 6, Zustand
- **Stripgame (M1+):** Phaser 3 lazy-loaded exclusively under `src/game/**` on route `/strip` (zero KB impact on the diary/home screens). Phaser never imports `useAppStore` or `backend`; outcomes pass through a typed event bridge to `StripGameScreen.tsx`.
- **Bliksemvlucht (3D):** three.js lazy-loaded exclusively under `src/flight/**` on route `/vlucht`. `sim/` holds the rules (pure, unit-tested, no DOM), `view/` the picture, `ui/` the menus, `audio/` the synth. Rewards and progress go through one store action, `finishFlight` (season `s2`).
- **Backend:** Supabase (Auth, Postgres, Realtime, Storage, Edge Functions) behind a `Backend` adapter (`src/lib/backend/`). A keyless local-first `LocalBackend` (IndexedDB + BroadcastChannel) runs automatically when no Supabase env keys are set. Live runs from `gh-pages`; setup is in `docs/deploy.md`.
- **Several devices, one hero:** every profile write carries what it was based on (`Since`) and is merged by `src/lib/profileMerge.ts`; never write a profile around `safeUpdateProfile`. `src/lib/deviceDiary.ts` brings the diary a device already had into the shared family.
- **OCR:** `OcrProvider` interface (`src/lib/ocr/`). Default: Tesseract.js, fully client-side with bundled language data (offline, keyless). Optional: Supabase Edge Function `ocr-label` (Anthropic Messages API).
- **Logging:** everything goes through the plate (`src/lib/plate.ts`, `src/hooks/usePlate.ts`, child and parent each their own) and one store action, `logPlate`; the rows of one plate share a `client_id` prefix. `src/lib/mealText.ts` reads sentences, `habits.ts` learns what is usual, `logCheck.ts` finds slips, `dayPlan.ts` and `teamMeals.ts` keep laid-out and named meals in the parent's own `gear` (no migration). Parents log at `/hq/log`.
- **Food library values:** the seed migrations plus corrections in `supabase/migrations/*_food_values.sql` (from the RIVM table, NEVO code per row) are the only source; `npm run gen:foods` writes `seedFoods.ts` and `formerFoodValues.ts`. Old logs keep their value; repeating one (`entryToRepeat`) or a stored meal (`renewed`) takes today's.
- **Diary export:** `src/lib/export/` works a period out once (`diary.ts`) and writes it as PDF, Excel or CSV with its own small writers (no library, offline). `report.ts` lays pages out as plain marks that the PDF, the preview and the printer share. `loadEntries` in the store reads any period.
- **Hero look:** `src/lib/heroFace.ts` holds the only drawing of the face and hair; `HeroFigure`, `loek-held.svg` (`node scripts/render-hero-svg.mjs`) and the 3D head use it. The canvas games, the Phaser strip included, get the child's own hero as a picture from `useHeroSprite`. After a change also run `scripts/render-flight-art.mjs`. Never put photos in this repository.
- **Audio & Voice:** Pre-recorded static audio in `public/audio/` (offline-first), optional live TTS via Supabase Edge Function `hero-voice`, with Dutch Web Speech (`nl-NL`) fallback.
- **Barcodes:** own EAN reader (`src/lib/barcodeReader.ts`) because Safari has no `BarcodeDetector`.
- **PWA:** vite-plugin-pwa (autoUpdate) + IndexedDB offline outbox with last-write-wins sync, a copy of the last family data to open without internet (`src/lib/snapshot.ts`, hosted mode only) and ordering of profile writes against realtime echoes (`src/lib/profileSync.ts`).

## Commands

- `npm run dev` — start the dev server (http://localhost:5173)
- `npm run build` — typecheck + production build (fails if `VITE_ELEVENLABS_API_KEY` is set)
- `npm run lint` — ESLint over `src`, `scripts`, and `supabase/functions`
- `npm test` — Vitest unit tests (`src/**/__tests__/**/*.test.ts`)
- `node scripts/verify-game.mjs` — Playwright end-to-end gamification smoke test (390×844)
- `node scripts/verify-{flow,log,scanner,hq,flight,screens}.mjs` — onboarding and realtime, logging by child and parent, scanner, parents, 3D game, and every screen on phone and tablet (axe, 48px targets, keyboard, child language)
- `node scripts/verify-cloud.mjs` — hosted mode on bad networks with a mocked Supabase; `SUPABASE_KEY=… node scripts/verify-family.mjs` — two phones and a tablet on a real local Supabase (`npx supabase start`); `node scripts/verify-pwa.mjs http://localhost:4173` against `npm run preview`
- `npm run db:test` — apply all migrations to local Postgres under a Supabase-compatible harness (both default-rights settings), check them with `docs/setup/check-project.sql` and run the RLS proof
- `npx supabase db push` — push migrations to the linked hosted project (see README for linking)
- `npm run icons` — regenerate PWA PNG icons from the SVG source (Playwright)

## Non-Negotiable Conventions

1. **Fair Logstreak (never reward eating less):** A day counts for the child's Logstreak when `>= 3` eating moments are logged AND the daily Superdrankje target is reached, OR when a parent signs off the day in HQ (`isCompleteLogDay` in `src/lib/gamification.ts`). Going over the protein budget NEVER breaks the streak or penalizes the child in-game. Parents keep a separate medical "groene dagen" stat in HQ.
2. **Food is never the enemy:** Game obstacles and villains are strictly neutral (Kortsluit-bots, storm clouds, Dr. Duister, meteors) — never "bad foods".
3. **Child vs. Parent language:** Child-facing UI NEVER shows grams or the word "eiwit" — it says "brandstof". Parent-facing Sidekick HQ screens show grams, "eiwit", and mg Phe. UI copy is Dutch (informal "jij/je", max ~8 words/line for the child); code, comments, and commit messages are English.
4. **Never block play on health data:** The child can always play levels even with 0 logs today (just with fewer power-up cards).
5. **Single celebration per log:** Completed daily missions auto-claim inside `addEntry`. `AppShell` enforces a central modal queue (max 1 modal at a time: loot → reward → level-up → new badge card; none at all on `/hq` and `/settings`), and `GameToastStack` stays hidden while a modal is open.
6. **Stripheld theme & accessibility:** Tokens live in `tailwind.config.js`: ink `#141414`, paper `#FFF8DC`, comic-yellow `#FFD60A`, comic-red `#D92B2A` (the only red that carries white text), comic-blue `#00A8E8`, comic-green `#2ECC71`, comic-purple `#8B5CF6`, dark cowl `#1D243B`. Mobile-first at 390×844, touch targets `>= 48px`, `prefers-reduced-motion` respected, contrast `>= 4.5:1`, NEVER yellow icons on yellow backgrounds (use outlined SVGs from `src/components/ComicIcons.tsx`).
7. **Visual assets:** Custom comic-book art (WebP `@2x`/`@3x` & per-chapter texture atlases) loaded via an asset manifest (`<Art name="..." />`), with crisp SVG fallbacks. No Marvel/DC/Nintendo look-alikes, no text baked into art assets, transferable license.
8. **Security & privacy:** No external analytics, no new PII. Secrets ONLY via server-side Supabase secrets or local non-`VITE_` `.env` for offline build scripts. `VITE_ELEVENLABS_API_KEY` is hard-blocked in `vite.config.ts`.
9. **A log is never lost:** `isNetworkError` in `src/lib/outbox.ts` decides what is queued and retried. Only a definite refusal by the server may remove a log from the screen.
10. **State & persistence:** All hero rewards (XP, coins, tokens, gear) go through `applyHeroDelta` in `useAppStore` (one profile write per action). Schema changes only via SQL migrations in `supabase/migrations/` with `family_id` RLS on every table.
11. **No regex lookbehind** (`(?<`): iPads below iOS 16.4 cannot parse it and the whole app stays blank.
