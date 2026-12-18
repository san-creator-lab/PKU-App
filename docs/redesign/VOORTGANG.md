# Hero Fuel — Voortgang tablet-redesign

## Fase 0 — Vangnet (afgerond)

- **Branch:** `redesign/00-vangnet` (afgesplitst van `redesign/tablet`, die direct van `main` komt; `main` blijft ongemoeid).
- **Nulmeting checks:**
  - `npm run lint`: **geslaagd** (0 fouten, 0 waarschuwingen).
  - `npm run build`: **geslaagd** (`tsc -b && vite build`, 2,87 s, 57 PWA precache entries).
  - `npm test`: **geslaagd** (3 testbestanden, 16/16 Vitest-tests groen).
- **Nulmeting verify-scripts (tegen `http://localhost:5173`):**
  - `verify-flow.mjs`, `verify-hq.mjs`, `verify-scanner.mjs`: faalden eerst door hardcoded Linux Chromium-pad (`/opt/pw-browsers/chromium`). Na toevoegen van portable Chrome-detectie (gelijk aan `verify-game.mjs`) falen alle drie op een **bestaande verouderde selector** (`text=/missies van vandaag/i`), omdat het huidige dashboard op `main` de knoptekst *"Missies & Dagboek"* gebruikt. (In Fase 2/3/7/8 worden de betreffende verify-scripts per fase bijgewerkt op het nieuwe gedrag.)
  - `verify-game.mjs`: 11/11 checks tot en met het spel slagen; faalt daarna op een **bestaande Playwright strict-mode violation** op `getByRole('link', { name: /winkel/i })` doordat `AvatarRoomScreen` nu 2 links naar `/shop` toont (de *"Volgende upgrade"*-previewkaart én de *"Heldenwinkel"*-kaart).
- **Schermafbeeldingen (`scripts/shoot-all.mjs`):**
  - Uitgebreid met twee opnamerondes via `startDemoMode('hero')` en `startDemoMode('sidekick')`:
    - **Telefoon (390×844):** `test-results/screens-phone/` (14 schermen: `01-start` t/m `14-instellingen`).
    - **Tablet liggend (1194×834):** `test-results/screens-tablet/` (14 schermen: `01-start` t/m `14-instellingen`).
- **Afwijkingen van het ontwerp:** Geen — in Fase 0 is geen applicatie-UI gewijzigd.

## Fase 1 — Fundament (afgerond)

- **Branch:** `redesign/01-fundament` (afgesplitst van `redesign/tablet`).
- **Gebouwd:**
  - **Lettertypen offline:** `@fontsource/barlow-condensed` (800 recht, 900 cursief) en `@fontsource/caveat` (500, 700) geïnstalleerd en geïmporteerd in `src/main.tsx`; Google Fonts-link verwijderd uit `index.html`; `.comic-heading` omgezet naar Barlow Condensed (`900 italic uppercase`, `line-height: 1`).
  - **Kleurtokens:** Alle tokens uit `ONTWERP.md` hoofdstuk 1 toegevoegd aan `tailwind.config.js`; rood (`comic.red`, `hero.400/500`, `power.red`) aangepast naar `#D92B2A` voor WCAG AA-contrast met wit.
  - **SVG-iconen:** `src/components/ComicIcons.tsx` uitgebreid met alle 24 comic-iconen (`ComicHome`, `ComicBolt`, `ComicPerson`, `ComicLockOpen`, `ComicLockClosed`, `ComicFlame`, `ComicShield`, `ComicStar`, `ComicCheck`, `ComicPlus`, `ComicMinus`, `ComicCross`, `ComicBottle`, `ComicScanFrame`, `ComicSearch`, `ComicBook`, `ComicChest`, `ComicPencil`, `ComicEye`, `ComicBell`, `ComicClock`, `ComicSliders`, `ComicDocument`, `ComicArrowLeft`, `ComicArrowRight`).
  - **Bouwstenen (`src/components/ui/`):** `Panel` (held/ouders), `ComicButton` (rood/geel/wit), `Chip`, `Stamp`, `Switch` (`role="switch"`, 56×30 zichtbaar, 44 px raakvlak) en `FuelCells` (omgevormd vanuit `FuelTank.tsx` met `Math.ceil(limit)` genummerde blokjes, groene vulling, `zone-warn`/`zone-full` lege tinten en schuin gestreepte vooruitblik).
  - **Held (`loek-held.svg`):** Geregistreerd als `'loek-held'` in `src/assets/manifest.ts`; `HeroAvatar.tsx` omgeschakeld met exact uitgelijnde cosmetische lagen (`helm_vizier`, `helm_kroon`, `helm_ruimte`, `helm_ninja`, aura's, maatje) op `viewBox="10 28 225 350"`. `flits-hero` blijft ongewijzigd voor het Phaser-spel.
- **Checks:** `npm run lint` (0 waarschuwingen), `npm run build` (2,56 s, 65 PWA precache entries), `npm test` (16/16 groen).
- **Schermafbeeldingen:** 28 schermen vastgelegd op 390×844 en 1194×834 in `test-results/fase1/`; visueel gecontroleerd op Basis, Heldenkamer en Eetschrift.
- **Afwijkingen van het ontwerp:** Geen.

## Fase 3 — Basis (afgerond)

- **Branch:** `redesign/03-basis` (afgesplitst van `redesign/tablet`).
- **Gebouwd:**
  - **`src/lib/nextUp.ts` + `src/lib/__tests__/nextUp.test.ts`:** Pure functie `determineNextUp()` volgens `ONTWERP.md` hoofdstuk 7 met de standaard tijdvakken (Ontbijt `06:00`, Middag `11:30`, Tussendoor `15:00`, Avond `17:00`), drankje-prioriteit wanneer geopend, en *"Alles binnen voor vandaag!"* zonder logknop. 6/6 nieuwe Vitest-tests groen.
  - **`src/hooks/useIsTablet.ts`:** Breakpoint-hook (`min-width: 1024px`) zodat telefoon en tablet nooit dubbele verborgen koppen of animaties in de DOM renderen.
  - **`src/components/basis/`:** Vijf modulaire componenten naar exact voorbeeld van `reference/basis.html`: `HeroStage` (`night`-podium met stralen, zon, Loek, tekstballon en volgende upgrade), `AdventureCard` (Bliksemstad-kaart), `FuelPanel` (grote `FuelCells` + *"Mijn schrift"*), `NextUpCard` (gele kaart *"Nu aan de beurt"* + 4 `Stamp`-rondjes + blauwe drankje-knop) en `StreakCard` (rode streakkaart met Ma–Zo weekrondjes en schilden).
  - **`src/screens/HeroDashboard.tsx`:** Volledige twee-koloms tablet-indeling vanaf `lg` (kopbalk 60 px, links 392 px podium + avontuur, rechts brandstofpaneel, kristalkaart/stempelbonus wanneer actief, *"Nu aan de beurt"*, en onderaan `MissionsPanel` altijd open naast `StreakCard`). Telefoonweergave (`< lg`) ongewijzigd.
  - **`scripts/verify-game.mjs`:** Strict-mode linkselector op `AvatarRoomScreen` verduidelijkt naar `/heldenwinkel/i` (20/20 groen).
- **Checks:** `npm run lint` (0 waarschuwingen), `npm run build`, `npm test` (22/22), `verify-flow.mjs` (11/11, realtime 54 ms), `verify-game.mjs` (20/20).
- **Schermafbeeldingen:** 28 schermen op 390×844 en 1194×834 in `test-results/fase3/`; tablet Basis visueel vergeleken met `basis.html`.
- **Open beslissing (met standaard ingevuld):** Tijdvakken eetmomenten staan op Ontbijt `06:00`, Middag `11:30`, Tussendoor `15:00`, Avond `17:00`.
- **Afwijkingen van het ontwerp:** Geen. `FuelTank` blijft als alias naast `FuelCells` geëxporteerd zodat bestaande schermen blijven werken tot hun eigen fase.

## Fase 2 — Schil (afgerond)

- **Branch:** `redesign/02-schil` (afgesplitst van `redesign/tablet`).
- **Gebouwd:**
  - **`src/components/NavRail.tsx`:** Vaste zijbalk links (96 px breed, `#141414`, zichtbaar vanaf `lg` / 1024 px) met beide varianten uit `ONTWERP.md` hoofdstuk 4:
    - **Heldenvariant (`basis.html`):** gekanteld rood bliksemlogo, Basis (met `homePips`), gekanteld geel vakje Loggen (`72×72`), Held (met `heroPip`), en onderaan Ouders met slot en gestippelde rand. Actief item heeft wit vlak met rode schaduw `3px 3px 0 #D92B2A`.
    - **Oudervariant (`ouders-hq.html`, bij `/hq*` en `/settings*`):** geel open-slotlogo, Vandaag, Historie, Handboek, Meldingen, Instellen, en onderaan de gele knop *"Naar held"*. Hoofdvak krijgt rustige achtergrond `paper-calm` (`#FFFBEA`) zonder stippenraster.
  - **`src/components/AppShell.tsx` & `src/App.tsx`:** Onderbalk verborgen vanaf `lg`, `max-w-lg` losgelaten op tablet; `/scan`, `/strip` en `/strip/album` opgenomen in de schil (met zijbalk op tablet, ongewijzigd op telefoon). Speelschermen (`/strip/:levelId`, `/game`, `/game/jump`) blijven schermvullend.
  - **`vite.config.ts`:** PWA-manifest bijgewerkt naar `orientation: 'any'`, `theme_color: '#FFF8DC'`, `background_color: '#FFF8DC'`.
  - **`scripts/verify-flow.mjs`:** Verouderde dashboard- en tab-selectors bijgewerkt naar de huidige UI zonder enige controle af te zwakken (11/11 groen, realtime sync 60 ms).
- **Checks:** `npm run lint` (0 waarschuwingen), `npm run build`, `npm test` (16/16), `node scripts/verify-flow.mjs` (11/11).
- **Schermafbeeldingen:** 28 schermen op 390×844 en 1194×834 in `test-results/fase2/`; visueel gecontroleerd tegen `basis.html` en `ouders-hq.html` (`ComicSliders`-lijnen aangepast naar `currentColor` voor contrast op de donkere zijbalk).
- **Afwijkingen van het ontwerp:** Geen.

## Fase 3 — Basis (afgerond)

- **Branch:** `redesign/03-basis` (afgesplitst van `redesign/tablet`).
- **Gebouwd:**
  - **`src/lib/nextUp.ts` + `src/lib/__tests__/nextUp.test.ts`:** Pure functie `determineNextUp()` volgens `ONTWERP.md` hoofdstuk 7 met de standaard tijdvakken (Ontbijt `06:00`, Middag `11:30`, Tussendoor `15:00`, Avond `17:00`), drankje-prioriteit wanneer geopend, en *"Alles binnen voor vandaag!"* zonder logknop. 6/6 nieuwe Vitest-tests groen.
  - **`src/hooks/useIsTablet.ts`:** Breakpoint-hook (`min-width: 1024px`) zodat telefoon en tablet nooit dubbele verborgen koppen of animaties in de DOM renderen.
  - **`src/components/basis/`:** Vijf modulaire componenten naar exact voorbeeld van `reference/basis.html`: `HeroStage` (`night`-podium met stralen, zon, Loek, tekstballon en volgende upgrade), `AdventureCard` (Bliksemstad-kaart), `FuelPanel` (grote `FuelCells` + *"Mijn schrift"*), `NextUpCard` (gele kaart *"Nu aan de beurt"* + 4 `Stamp`-rondjes + blauwe drankje-knop) en `StreakCard` (rode streakkaart met Ma–Zo weekrondjes en schilden).
  - **`src/screens/HeroDashboard.tsx`:** Volledige twee-koloms tablet-indeling vanaf `lg` (kopbalk 60 px, links 392 px podium + avontuur, rechts brandstofpaneel, kristalkaart/stempelbonus wanneer actief, *"Nu aan de beurt"*, en onderaan `MissionsPanel` altijd open naast `StreakCard`). Telefoonweergave (`< lg`) ongewijzigd.
  - **`scripts/verify-game.mjs`:** Strict-mode linkselector op `AvatarRoomScreen` verduidelijkt naar `/heldenwinkel/i` (20/20 groen).
- **Checks:** `npm run lint` (0 waarschuwingen), `npm run build`, `npm test` (22/22), `verify-flow.mjs` (11/11, realtime 54 ms), `verify-game.mjs` (20/20).
- **Schermafbeeldingen:** 28 schermen op 390×844 en 1194×834 in `test-results/fase3/`; tablet Basis visueel vergeleken met `basis.html`.
- **Open beslissing (met standaard ingevuld):** Tijdvakken eetmomenten staan op Ontbijt `06:00`, Middag `11:30`, Tussendoor `15:00`, Avond `17:00`.
- **Afwijkingen van het ontwerp:** Geen.
