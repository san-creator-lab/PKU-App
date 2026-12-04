# Hero Fuel — Project Rules

Always follow these hard rules when working on Hero Fuel:

1. **Reward honest, complete logging — NEVER eating less.**
   - Logstreak (`isCompleteLogDay` in `src/lib/gamification.ts`) requires `>= 3` logged meals + daily Superdrankje target met, OR parent sign-off in HQ.
   - Going over the daily protein budget NEVER reduces game power, NEVER breaks the streak, and NEVER blocks playing.
2. **Food is never the enemy.**
   - All enemies/obstacles are neutral comic-book threats (Kortsluit-bots, storm clouds, Dr. Duister, meteors).
3. **Strict child vs. parent separation.**
   - Child screens NEVER display grams (`g`) or the word `eiwit`; use `brandstof`.
   - Grams, `eiwit`, Phe (mg), and "groene dagen" belong exclusively in Sidekick HQ (`/hq`, `/settings`).
   - Child copy is Dutch (informal `jij/je`), max ~8 words per line, read aloud via `src/lib/voice.ts`.
4. **Accessibility & Stripheld style.**
   - Design mobile-first for `390×844`, touch targets `>= 48px`, `prefers-reduced-motion` respected, contrast `>= 4.5:1`.
   - Palette from `tailwind.config.js`: `#141414` ink, `#FFF8DC` paper, `#FFD60A` yellow, `#E62E2D` red, `#00A8E8` blue, `#2ECC71` green, `#8B5CF6` purple.
   - NEVER place yellow icons/emojis (`⚡`, `⭐`) on yellow backgrounds; use outlined SVG icons (`src/components/ComicIcons.tsx`) or dark `#141414` pills.
   - Original art only (no Marvel/DC/Nintendo look-alikes, no text baked into sprites/art).
5. **Architecture boundaries.**
   - All hero profile reward writes go through `applyHeroDelta` in `src/hooks/useAppStore.ts`.
   - Max 1 modal open at a time via `AppShell`'s central queue (`rewardBurst` → `levelUpPending` → `badgeQueue`).
   - Phaser 3 lives strictly in `src/game/**`, lazy-loaded on `/strip`, communicating with React only via a typed event bridge (never importing `useAppStore` or `backend`).
   - API keys NEVER enter the client bundle (`VITE_ELEVENLABS_API_KEY` fails the production build).
6. **Quality gate.**
   - Before finishing any milestone, `npm run build`, `npm run lint`, `npm test`, and `node scripts/verify-game.mjs` must all pass.
