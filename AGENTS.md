# Hero Fuel — regels voor de agent

Hero Fuel is een PWA waarmee een kind met PKU zelf bijhoudt wat het eet. Het dagbudget is streng (standaard 8,0 g eiwit). Het kind heet in de app de held, de ouders zijn sidekicks. De app is een superheldenspel, geen medisch hulpmiddel.

Stack: React 18, Vite 5, TypeScript, Tailwind 3, Framer Motion, React Router 6 (HashRouter), Zustand, Phaser (stripavontuur) en three.js (Bliksemvlucht). Backend via een adapter in `src/lib/backend/` (Supabase, of lokaal IndexedDB zonder sleutels).

## Het tablet-redesign (fase 0 t/m 10 gebouwd)

De stand per fase, de afwijkingen en de open punten staan in `docs/redesign/VOORTGANG.md`. Voor nieuw UI-werk gelden de regels hieronder nog steeds.

Lees vóór elk UI-werk, in deze volgorde:

1. `docs/redesign/BOUWPLAN.md` — fasen, bestanden en wanneer een fase klaar is.
2. `docs/redesign/ONTWERP.md` — kleuren, typografie, componenten en regels per scherm.
3. `docs/redesign/reference/*.html` — het ontwerp zelf, op 1194×834. Dit is de bron van waarheid voor hoe iets eruitziet. Open het in de browser en neem exacte maten over uit de inline styles.

Werkwijze:

- Eén fase per taak. Maak eerst een implementatieplan voor die fase en wacht op akkoord voordat je code wijzigt.
- De app staat live vanaf de branch `gh-pages`. Een push naar `main` start alleen een Action die niets live mag zetten (zie `docs/deploy.md`). Werk op een eigen branch per fase, afgesplitst van de verzamelbranch `redesign/tablet` (die zelf van `main` komt, niet van de standaardbranch van de repo: die loopt achter).
- Na elke fase: `npm run lint`, `npm run build` en `npm test` zonder fouten. Draai daarna de verify-scripts die bij de fase horen (staan in het bouwplan).
- Controleer elk scherm in de browser op twee formaten: 1194×834 (tablet liggend) en 390×844 (telefoon). Leg van beide een schermafbeelding vast en vergelijk de tablet met het referentiebestand.
- Commit-berichten, code en commentaar in het Engels. Tekst in de app in het Nederlands, je-vorm.
- Geen nieuwe afhankelijkheden behalve de pakketten die het bouwplan noemt.

## Harde regels (gaan boven het ontwerp)

Toon en inhoud:

- In alles wat het kind ziet staat nooit "eiwit", "protein" of "gram". Het heet brandstof. Getallen als "3,1 van 8" mogen wel.
- Ouderschermen (alles onder `/hq` en `/settings`) tonen wel gram eiwit en mg Phe.
- Nooit straffen of beschamen. Over het budget gaan krijgt een rustige, hoopvolle tekst. Geen rood alarm, geen uitroeptekens met een verwijt.
- De logstreak beloont volledig loggen, nooit minder eten. De regel staat in `isCompleteLogDay` in `src/lib/gamification.ts`: minstens 3 logs en alle superdrankjes, of door een ouder afgetekend. Verander die regel niet.
- Meldingen aan het kind bevatten nooit grammen of het woord eiwit.

Data en logica:

- Verander geen voedingswaarden in `src/lib/data/seedFoods.ts` of in de migraties, en verander de zone-grenzen in `zoneFor` niet (groen onder 75%, let op vanaf 75%, bijna vol vanaf 87,5%, daarboven over).
- Alle beloningen (XP, sterren, speelbeurten, gear) lopen via `applyHeroDelta` in `src/hooks/useAppStore.ts`. Eén profielschrijfactie per handeling.
- Schemawijzigingen alleen als SQL-migratie in `supabase/migrations/`, met RLS op `family_id`. In dit redesign zijn geen schemawijzigingen nodig; stel het eerst voor als je denkt van wel.
- Geen sleutels in code. Alles wat extern is zit achter een adapter met een lokale standaard.
- Er mag altijd maar één dialoog of viering tegelijk open staan (zie `activeModal` in `src/components/AppShell.tsx`).

Bouwregels:

- De telefoonweergave blijft werken. Ouders gebruiken de app op hun telefoon. De tablet-layout komt erbij vanaf de Tailwind-breakpoint `lg` (1024 px breed); daaronder blijft de huidige kolom.
- Raakvlakken zijn minstens 48 px. Tekst heeft minstens contrast 4,5:1. Wit op rood alleen met `#D92B2A`, niet met het oude `#E62E2D`.
- Bedieningselementen zijn echte `<button>`, `<a>` of `<input>` met label. Icoonknoppen krijgen een `aria-label`.
- Iconen in de schil en op knoppen zijn SVG-componenten uit `src/components/ComicIcons.tsx`, geen emoji. Emoji die uit de voedingsdata komen (het `emoji`-veld van een product) mogen in lijsten blijven staan.
- `prefers-reduced-motion` blijft gerespecteerd.
- Zware schermen blijven lazy geladen (scanner, HQ, spel).

## Bij twijfel

De waarheid is de code, `tailwind.config.js` en `docs/redesign/ONTWERP.md`. Houd `CLAUDE.md` en `README.md` bij als je iets wezenlijks verandert.

## Commando's

- `npm run dev` — ontwikkelserver op http://localhost:5173 (zonder Supabase-sleutels draait alles lokaal)
- `npm run build` — typecheck en productiebuild
- `npm run lint` — ESLint, nul waarschuwingen toegestaan
- `npm test` — Vitest (logstreak, outbox, sync, meldingen, spelregels)
- `node scripts/verify-flow.mjs`, `verify-game.mjs`, `verify-hq.mjs`, `verify-scanner.mjs`, `verify-flight.mjs`, `verify-screens.mjs` — Playwright-controles tegen de draaiende dev-server
- `node scripts/verify-cloud.mjs` — loggen met Supabase op slecht internet (nagebootst, start een eigen server)
- `SUPABASE_KEY=… node scripts/verify-family.mjs` — een heel gezin op een echte, lokale Supabase (Docker): twee telefoons en een tablet
- `node scripts/verify-pwa.mjs http://localhost:4173` — offline, tegen `npm run preview`
- `node scripts/shoot-all.mjs` — schermafbeeldingen van elk scherm

## Niet doen zonder uitdrukkelijk akkoord

- Naar `main` of `gh-pages` pushen, of op een andere manier live zetten.
- Een pushserver, betaalde dienst of nieuw account opzetten.
- De inlogmethode veranderen.
- De spelfiguur in het Phaser-spel (`src/game/`) vervangen.
- Bestaande schermen of routes verwijderen.
