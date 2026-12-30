# Hero Fuel ⚡

A PWA with which a child with PKU keeps its own daily protein ("fuel") diary:
strict 8.0 g/day budget by default, shared in real time between the child
(**Hero**) and parents (**Sidekicks**) on tablets and phones. The whole UX is
a comic-book superhero game. Dutch UI (informal), designed on 1194×834 (tablet)
and 390×844 (phone).

The child-facing UI never says "eiwit/protein": it says **brandstof (fuel)**.

Built for a 9 year old who has to *want* to open it. A meal the family
has more often is one tap and "Loggen!"; a new one is one sentence:
`2 boterhammen met jam en 60 g komkommer`. Logging is what powers the games:

- **Bliksemvlucht** (`/vlucht`), a 3D flight game over the city of Bliksemstad:
  30 missions in 6 districts with 90 bliksems to win, free flight with 24 comic
  pages to find, a daily flight, a boss per district, a duel for two on one screen, a photo
  mode and a replay film. Today's logs switch on extra powers.
- **Flits en de Stroom van Bliksemstad** (`/strip`), the 2D comic adventure.
- **Fuel Rush** and **Astro Sprong**, two short arcade games. A run costs a
  token, a log earns one.
- A reward economy around the diary: daily missions, a crystal and a bonus
  chest, a shop whose suits, capes, masks and pets show on the hero in every
  game, collectable cards, and a Logstreak with shields.

Parents get **Ouders HQ**: grams, mg Phe, trend, what needs attention, a
diary export (PDF, Excel, CSV) and alerts per device.

### Logging

Everything goes on a **plate** first, and the whole plate is logged at once
(every product stays its own row for the dietitian).

- **One sentence** (`src/lib/mealText.ts`): reads products, amounts, spoons and
  slices, also through the microphone of the keyboard, offline and without any
  service. It forgives a nine-year-old's spelling and never guesses in silence:
  "kaas" can be a vegan slice or real cheese, so it asks, unless this child
  always has the same one.
- **Habits** (`src/lib/habits.ts`): what this child usually has at this moment
  comes first, with last time's amount.
- **Slips** (`src/lib/logCheck.ts`): a forgotten comma, the same thing twice, or
  ordinary bread where it is always low-protein bread gives one calm question,
  never a refusal. "Foutje?" takes a log and its reward back.
- **Parents** (`/hq/log`): any day and moment, exact figures, undo. Lay a meal
  out for later and it waits for the child on the Basis; fill the rest of a day
  in one tap; weigh one pan and get the value of a portion; save meals under a
  name; and "Even nakijken" lists the logs that deserve a second look.

## Quick start (zero setup)

```bash
npm install
npm run dev          # http://localhost:5173
```

Without Supabase keys the app runs on the keyless **local backend**
(IndexedDB + BroadcastChannel): every feature works on one device — accounts,
family codes, logging, gamification, the scanner, offline — and "realtime"
syncs across tabs/PWA windows. Perfect for demo and development. Add Supabase
keys (below) and the same UI runs on Auth + Postgres + Realtime across real
devices; the adapter (`src/lib/backend/`) picks the backend at startup.

Other commands:

```bash
npm run build        # typecheck + production build (PWA)
npm run lint         # ESLint over src, scripts and the edge function
npm run preview      # serve the production build
npm run db:test      # apply migrations to local Postgres + run the RLS proof
npm run icons        # regenerate PWA icons (Playwright)
npm run gen:foods    # regenerate the local seed-food module from the SQL seed
```

Verification scripts (Playwright, expects `npm run dev` on :5173 unless noted):

```bash
node scripts/verify-flow.mjs       # onboarding, logging, join, realtime (2 sessions)
node scripts/verify-log.mjs        # both sides of logging, start to finish, phone + tablet
node scripts/verify-scanner.mjs    # barcode, label OCR, low-confidence fallback
node scripts/verify-hq.mjs         # HQ, trend, history, streak repair, export, alerts
node scripts/verify-game.mjs       # missions, chest, stars, arcade, shop buy/equip
node scripts/verify-flight.mjs     # a whole Bliksemvlucht mission, duel, landscape
node scripts/verify-screens.mjs    # every screen: axe, targets, keyboard, child language
node scripts/verify-cloud.mjs      # hosted mode on bad networks (mocked Supabase, own server)
SUPABASE_KEY=<key> node scripts/verify-family.mjs   # two phones and a tablet on a local Supabase (Docker)
node scripts/verify-pwa.mjs http://localhost:4173   # PWA/offline (run preview first)
node scripts/shoot-all.mjs         # screenshot every screen on phone and tablet
node scripts/render-flight-art.mjs # redraw the comic pages from the 3D models
node scripts/render-hero-svg.mjs   # rewrite loek-held.svg after changing the hero's face
```

## Going live with a shared database

**➡️ Follow [`docs/deploy.md`](docs/deploy.md)** (Dutch). In short: create a
Supabase project, paste
[`docs/setup/all-migrations.sql`](docs/setup/all-migrations.sql) into the SQL
editor, turn off "Confirm email", build with the project URL and publishable key,
and put `dist/` on `gh-pages`. The family then joins with a team code.

## Supabase setup

The schema lives **exclusively** in `supabase/migrations/`: tables, grants, RLS
policies, the functions for creating, joining and locking a family, the realtime
publication, the storage bucket and the food seed (138 products). Grants are
explicit, because new projects no longer expose tables by themselves.

### Hosted project

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Or paste `docs/setup/all-migrations.sql` once. Then copy `.env.example` to `.env`,
fill in the two `VITE_SUPABASE_…` values and run `npm run dev`.

### Local stack (Docker)

```bash
npx supabase start        # Postgres, Auth, Realtime and Storage on this machine
```

It prints the API URL and the publishable key, and applies the migrations on
start (or `npx supabase db reset`). `scripts/verify-family.mjs` runs against it.

After a schema change: `npm run gen:sql`, `npm run db:test`, and

```bash
npx supabase gen types typescript --local > src/lib/database.types.ts
```

### Several devices, one hero

- **Every profile write says what it changed.** It carries the row it was based on
  (`Since`), is stored only when that row is still the latest (`updated_at`), and is
  otherwise worked out again on the new one (`src/lib/profileMerge.ts`). Stars and
  drinks add up, choices win per item, a day is closed once, and a retry is not
  counted twice. Rewards from three devices at the same moment all count.
- **One live line per family.** It reads everything again whenever it opens, so a
  phone that slept catches up by itself.
- **The team code works for two days.** After that a parent makes a new one. Wrong
  codes are counted, and nobody can move to another family or change their role.
- **The diary a device already had** can be brought along (`src/lib/deviceDiary.ts`).
  It is only read, never removed.

## Row Level Security — proof

Every family-scoped table is RLS-protected and scoped to `family_id`; `foods`
is read-only for clients. `npm run db:test` applies the **unmodified**
migrations to a scratch database on local PostgreSQL under a
Supabase-compatibility harness (`scripts/db/harness.sql`: `anon`/
`authenticated` roles, `auth.uid()` reading `request.jwt.claims`, realtime
publication, storage stubs) and then executes cross-family attacks exactly as
PostgREST would run them.

The captured run lives in [`docs/rls-proof.md`](docs/rls-proof.md) and shows,
among 14 assertion groups: a member of family B SELECTing family A's
`food_entries` → **0 rows**; INSERTing into family A → **denied**
(`new row violates row-level security policy`); UPDATE/DELETE → **0 rows
affected**; `join_family('000000')` → `invalid_family_code`; a fresh account
joining with the real code and then seeing the family's data; `foods` INSERT
→ denied; `anon` → no rows anywhere.

## OCR — switching providers

The Hero Scanner uses an `OcrProvider` interface (`src/lib/ocr/`).

- **Default: `tesseract`** — fully client-side, zero keys, works offline.
  Worker/wasm/traineddata are copied from npm into `public/` at
  dev/build time (`scripts/copy-ocr-assets.mjs`) and served same-origin, so
  no CDN is ever contacted. A nutrition-label parser repairs the classic
  OCR mistakes (glued units, dropped decimal commas) by exploiting the
  mathematical link between the per-100 g and per-portion columns.
- **Optional: `anthropic`** — the Supabase Edge Function
  `supabase/functions/ocr-label` reads the label with the Anthropic Messages
  API (`claude-sonnet-4-6`, strict JSON schema output). To switch:

  ```bash
  npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
  npx supabase functions deploy ocr-label
  # .env:
  VITE_OCR_PROVIDER=anthropic
  ```

Either way, results below the confidence threshold (0.55) drop the user into
a friendly manual-entry fallback ("Mijn scanner heeft hulp nodig! 🛠️").

## PWA & offline

- `vite-plugin-pwa` (autoUpdate) with generated icons (incl. maskable);
  installable via Add to Home Screen on iOS and Android.
- The app shell is precached — the app opens with no network.
- Writes go through an IndexedDB outbox when the backend is unreachable and
  flush FIFO on reconnect; entries carry a client-generated `client_id` and
  the backends upsert on it, so retries are idempotent and conflicts resolve
  last-write-wins on `updated_at`.
- A log is never thrown away on a temporary failure: no network, a slow or
  failing server and an expired session all keep it queued and on screen. The
  queue retries every 15 seconds, on reconnect and when the app wakes up.
- Hosted mode keeps a copy of the last family data in IndexedDB
  (`src/lib/snapshot.ts`), so the app opens without internet. Signing out
  deletes that copy.
- Realtime echoes of an older profile write never undo a newer one
  (`src/lib/profileSync.ts`).
- OCR assets (multi-MB) and the comic pages are cached on first use, keeping
  the install small.

## Architecture

```
src/
  components/   reusable UI: basis/, log/, plate/, hero/, hq/, settings/, arcade/, ui/
  screens/      one file per screen (dashboard, add, scanner, library, HQ, …)
  flight/       Bliksemvlucht: sim/ (rules, no DOM), view/ (three.js), ui/, audio/
  game/         the 2D comic adventure (Phaser)
  hooks/        useAppStore (zustand: auth/data/realtime/gamification), alerts
  lib/
    backend/    Backend interface + SupabaseBackend + LocalBackend
    ocr/        OcrProvider + Tesseract/Anthropic providers + label parser
    gamification.ts  XP, levels, zones, streaks, badges, weekly challenges
    outbox.ts   offline queue     snapshot.ts  open without internet
    profileSync.ts  order of profile writes and echoes
    barcodeReader.ts  EAN reader for browsers without BarcodeDetector (Safari)
    parentInsights.ts, alerts.ts  what HQ shows and warns about
    export/  diary to PDF, Excel and CSV, share sheet
    heroFace.ts  face and hair of the hero (2D, svg, 3D)
    i18n.ts  NL/EN
supabase/
  migrations/   schema + RLS + functions + realtime/storage + food seed
  functions/    ocr-label edge function (Anthropic; deploy-ready)
scripts/        db harness + RLS proof, OCR assets, icons, verify-* suites
```

## Decisions

- **Backend adapter with a keyless local default.** The brief demands "never
  block on external services": with no `.env` keys the app runs entirely
  local-first (IndexedDB + BroadcastChannel realtime) and is upgraded to
  Supabase by adding two env values — no code changes. The Supabase
  implementation is the production path and feature-complete (Auth,
  `postgres_changes` realtime scoped to the family, storage uploads,
  SECURITY-DEFINER RPCs).
- **Tested against a real Supabase.** `scripts/verify-family.mjs` runs a whole
  family (two phones, one tablet) on the local stack; `npm run db:test` proves the
  access rules on plain PostgreSQL (`docs/rls-proof.md`).
- **Schema extras beyond the brief's model:** `profiles.streak_last_date` and
  `profiles.shields_refilled_on` (deterministic streak/shield bookkeeping),
  `profiles.language`, `food_entries.client_id` (offline idempotency),
  `custom_foods.emoji`, `updated_at` columns + triggers,
  `unique(profile_id, badge_type)` and `unique(family_id, week_start)`.
- **`join_family` only joins accounts that have no family yet** — no silent
  family switching; `create_family` generates the unique 6-digit code
  server-side. Both are SECURITY DEFINER and validated in the RLS proof.
- **Gamification is hero-centric:** XP, streaks, shields and badges land on
  the family's hero profile (falling back to the viewer before a hero has
  joined), so a parent logging for the child still powers the child's hero.
- **Logstreak rules:** a day counts with at least 3 logged moments and the
  drinks of that day, or when a parent signs it off. Going over the budget
  never costs the streak. A missed day uses a shield if there is one, else the
  streak restarts; one shield refills each Monday. Filling in or signing off a
  past day repairs the streak afterwards; a repair never lowers it.
- **Zones scale with the configured limit** (green < 75%, yellow < 87.5%,
  red ≤ 100%, over) — matching the brief's 6/7/8 for the default 8.0 g.
- **Favoriting a seeded food clones it into `custom_foods`** — favorites sync
  across the family and the values become editable (seed stays read-only).
- **Local seed foods are generated from the SQL migration**
  (`npm run gen:foods`) so the demo backend and Postgres serve identical
  libraries with one source of truth.
- **i18n:** Dutch is complete; the English option in Settings covers the core
  flows and falls back to Dutch for long-tail strings (badges/challenges are
  NL-only in V1).
- **Notifications are device-local** (no push server): with permission, the
  open app reminds per meal, saves the streak, warns parents about the budget
  and sums up the week, inside quiet hours and a daily maximum. Settings says
  honestly that the app has to be open. Alerts for the child never mention
  grams.
- **Conflict resolution is last-write-wins** on `updated_at` with
  `client_id`-idempotent inserts. Concurrent offline XP updates from two
  devices can briefly under/over-count — acceptable at family scale.
- **Label photos** are downscaled to ≤640 px client-side; Supabase Storage
  (private bucket, family-scoped paths, signed URLs) or inline data URLs in
  local mode.
- **HashRouter** so the PWA works on any static host without rewrite rules.
- **Performance:** three.js loads only for `/vlucht`, Phaser only for a comic
  level, Tesseract only for a label scan; HQ, scanner and notebook are separate
  chunks. Bliksemvlucht measures the frame rate and picks one of its quality
  tiers. `prefers-reduced-motion` is respected everywhere.
- **Own trend chart instead of a chart library:** the bars are plain HTML
  buttons, so every day can be tapped and read by a screen reader.
- **Own barcode reader:** Safari on the iPad has no `BarcodeDetector`; the
  EAN-13/EAN-8 decoder in `src/lib/barcodeReader.ts` fills that gap offline.
- **All art is drawn in code** (SVG, canvas, three.js geometry); the comic
  pages are renders of the game's own models. No outside assets or licences.
- **Verification is scripted**: Vitest for the rules and Playwright suites for
  every flow, see the list above.

### Decisions — reward economy (gamification 2.0)

- **One migration, existing tables.** The whole economy lives on `profiles`
  (`coins`, `game_tokens`, `gear jsonb`) so family RLS and the realtime
  publication cover it unchanged; badges reuse the generic `badges` table.
  The `gear` bag holds owned/equipped cosmetics, the daily
  claims/chest/games-played state (auto-resets per day) and lifetime stats.
- **Every reward flows through one code path** (`applyHeroDelta` in the
  store): XP with level-up detection, coins (tracked for the saver badge),
  capped tokens, and a gear mutation — one profile write per action, which
  keeps offline/outbox and cross-device sync simple. Concurrent claims from
  two devices can double-award under last-write-wins; acceptable at family
  scale.
- **The arcade feeds the core loop instead of competing with it:** a Fuel
  Rush run costs one ⚡token and tokens are earned by logging fuel (1 per
  logged meal, max 5). No tokens → friendly nudge to log. Coin payout per
  run is capped (25) so grinding the game is never better than real
  missions.
- **Fuel Rush obstacles are neutral meteors, not "bad foods"** — the game
  never frames high-protein food as evil (tone rule: encourage, don't
  shame). Score = catching bolts/stars/power-fruit with a combo multiplier;
  losing is soft (shields, gentle thud, instant retry).
- **Daily missions are deterministic per date** (same trio on every device,
  no storage needed — completion is derived from today's entries) and are
  always completable at any hour; claims persist in the gear bag. Claiming
  all three unlocks a bonus chest: coins + a 25% chance at a random unowned
  cosmetic.
- **Coin sinks:** cosmetics (80–300) and an extra streak shield (150, max
  2 shields) so savings stay meaningful next to the Monday shield refill.
- **Streak multiplier** (×1.5 from 7 days, ×2 from 30) applies to the daily
  under-budget XP — streaks accelerate leveling, which unlocks gear tiers.
- **Sounds are a ~100-line WebAudio synth** (no audio assets), default on,
  toggle in Settings; failures are swallowed silently (audio is garnish).

## Known limitations (V1)

- Weekly-challenge progress for "log it yourself" needs a hero profile in the
  family (it counts entries logged by the hero's account).
- `scanner_pro` counts scans within the 60-day window the app keeps in memory.
- Local demo mode is per-browser: two *tabs* sync in realtime; two different
  browsers/devices need a Supabase project.

- Alerts need the app to be open; real push needs a server.
- Product data for an unknown barcode comes from Open Food Facts and needs
  internet.

Out of scope: multiple hero profiles, widgets, a layout of its own for a tablet
held upright (it uses the phone layout below 1024 px).

---

⚠️ **Medical note:** protein values in the seeded library are indicative.
Always verify against product labels or your dietitian. This app supports —
but never replaces — professional dietary advice.
