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
