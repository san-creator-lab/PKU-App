# Hero Fuel — bouwplan tablet-redesign

Dit plan is geschreven voor een codeer-agent (Google Antigravity) die het redesign in de bestaande code bouwt. Lees eerst `AGENTS.md` in de hoofdmap. De vormgeving staat in `ONTWERP.md` en in `reference/*.html`.

## Doel

De bestaande app krijgt een tablet-layout (liggend, vanaf 1024 px breed) in richting A · Stripboek. Het kind moet op de tablet in één oogopslag zien wat nu aan de beurt is en dat zelf loggen. Ouders controleren rustig het eiwitbudget. De telefoonweergave blijft werken zoals nu.

Alle functies bestaan al. Dit is een herbouw van de schermen, met vier kleine stukjes nieuwe logica (zie fase 3, 4, 8 en 9). Er zijn geen schemawijzigingen.

## Branches en live gaan

- De app staat live vanaf `gh-pages`. Het kind gebruikt die versie dagelijks. (De Action op `main` mag niets live zetten, zie `docs/deploy.md`.)
- Maak daarom één verzamelbranch `redesign/tablet` vanaf `main`. Elke fase krijgt een eigen branch daarvan (`redesign/01-fundament`, …) en gaat met een pull request terug naar `redesign/tablet`.
- `redesign/tablet` gaat pas naar `main` na uitdrukkelijk akkoord van Sander.

## Vaste keuzes

| Onderwerp | Keuze |
|---|---|
| Breakpoint | Tablet-layout vanaf Tailwind `lg` (1024 px). Daaronder de huidige kolom met onderbalk. Een iPad die rechtop staat (834 px breed) krijgt dus de huidige weergave. |
| Ontwerpmaat | 1194×834. Tussen 1024 en 1366 px breed schaalt de rechterkolom mee; de linkerkolom en de zijbalk houden hun vaste breedte. |
| Lettertypen | `@fontsource/barlow-condensed` erbij (800 recht, 900 cursief). Nunito blijft. Caveat via `@fontsource/caveat` in plaats van de Google Fonts-link in `index.html`, zodat het ook offline werkt. |
| Rood | `comic.red` en `hero.*` in `tailwind.config.js` worden `#D92B2A`. |
| Iconen | `src/components/ComicIcons.tsx` uitbreiden. Emoji verdwijnen uit de schil en van knoppen op de herbouwde schermen. |
| Held | `public/assets/hero/loek-held.svg`, als `'loek-held'` in `src/assets/manifest.ts`. Sinds december 2026 ook de spelfiguur in het Phaser-spel; `flits-hero` is vervallen. |
| Nieuwe mappen | Gedeelde bouwstenen in `src/components/ui/`. Pure rekenregels in `src/lib/`, elk met een Vitest-test. |

## Per fase

Elke fase eindigt met: lint, build en tests zonder fouten; schermafbeeldingen op 1194×834 en 390×844; een korte regel in `docs/redesign/VOORTGANG.md` met wat af is en wat is afgeweken van het ontwerp.

Breekt een verify-script door een bedoelde wijziging, pas dan het script aan op het nieuwe gedrag. Zwak een controle nooit af om hem groen te krijgen.

### Fase 0 — Vangnet

Doel: weten wat er nu werkt, en tablet-schermafbeeldingen kunnen maken.

1. `npm ci`, daarna `npm run lint`, `npm run build`, `npm test`.
2. Start `npm run dev` en draai `verify-flow`, `verify-game`, `verify-hq` en `verify-scanner`. Noteer de uitkomst in `VOORTGANG.md`, ook wat nu al faalt.
3. Breid `scripts/shoot-all.mjs` uit met een tweede ronde op 1194×834 in een eigen uitvoermap. Gebruik de bestaande demomodus (`startDemoMode`) voor gevulde schermen.

Klaar als: de nulmeting is vastgelegd en er van elk scherm een tablet-schermafbeelding van de huidige staat is.

### Fase 1 — Fundament

Doel: kleuren, letters, iconen en bouwstenen, zonder dat schermen van indeling veranderen.

Bestanden: `tailwind.config.js`, `src/index.css`, `src/main.tsx`, `index.html`, `src/components/ComicIcons.tsx`, `src/assets/manifest.ts`, `src/components/HeroAvatar.tsx`, nieuw `src/components/ui/*`.

1. Lettertypen installeren en importeren; `.comic-heading` gaat naar Barlow Condensed; de Google Fonts-link uit `index.html`.
2. Kleuren uit `ONTWERP.md` hoofdstuk 1 als tokens toevoegen; rood aanpassen.
3. Iconen toevoegen: huis, bliksem, persoon, slot (open en dicht), vlam, schild, ster, vinkje, plus, min, kruis, flesje, scankader, vergrootglas, boek, kist, potlood, oog, bel, klok, schuifjes, document, pijl links en rechts.
4. Bouwstenen maken: `Panel`, `ComicButton` (rood, geel, wit), `Chip`, `Stamp`, `Switch`, `FuelCells`. Bouw `FuelCells` door `FuelTank.tsx` om te vormen, niet ernaast.
5. Held: `'loek-held'` in het manifest; `HeroAvatar` toont die. De tekening heeft een andere verhouding (225×350) dan de oude; lijn de cosmetische lagen (helm, cape, aura, maatje) en `SUIT_FILTERS` opnieuw uit en controleer elk item uit de winkel.

Klaar als: alle schermen op de telefoon er hetzelfde uitzien op de koppen, het rood en de held na; alle winkelitems goed op de nieuwe held zitten.

### Fase 2 — Schil

Doel: op tablet een zijbalk, op telefoon de bestaande onderbalk.

Bestanden: `src/components/AppShell.tsx`, nieuw `src/components/NavRail.tsx`, `src/App.tsx`, `vite.config.ts`.

1. `NavRail` met twee varianten (held en ouders) volgens `ONTWERP.md` hoofdstuk 4. Oudervariant bij routes die met `/hq` of `/settings` beginnen.
2. In `AppShell`: vanaf `lg` de zijbalk tonen, de onderbalk verbergen en `max-w-lg` loslaten. De tellertjes (`homePips`, `heroPip`) verhuizen mee.
3. `/scan` en `/strip` krijgen op tablet dezelfde zijbalk. De speelschermen (`/strip/:levelId`, `/game`, `/game/jump`) blijven schermvullend.
4. PWA-manifest in `vite.config.ts`: `orientation` van `'portrait'` naar `'any'`, `theme_color` naar `#FFF8DC`.

Klaar als: op 1194×834 de zijbalk werkt op alle routes; op 390×844 niets is veranderd; `verify-flow` slaagt.

### Fase 3 — Basis

Referentie: `reference/basis.html`. Bestand: `src/screens/HeroDashboard.tsx`.

1. Tablet-indeling in twee kolommen. Haal het podium, de avontuurkaart, het brandstofpaneel en de streakkaart uit het scherm naar eigen componenten.
2. Nieuw: `src/lib/nextUp.ts` met de regel uit `ONTWERP.md` hoofdstuk 7, als pure functie met tests (ochtend, middag, alles gelogd, alleen drankje open). Daarop de kaart `NextUpCard`.
3. Dagmissies staan op tablet altijd open (op telefoon blijft het uitklappen).
4. De dagelijkse kristalkaart en de bonus voor vier stempels blijven bestaan; toon ze direct onder de brandstofmeter. De kolom mag dan scrollen.

Klaar als: de kaart op elk moment van de dag het juiste eetmoment toont; loggen vanaf de kaart het juiste eetmoment voorselecteert (`/add?meal=…`); `verify-flow` en `verify-game` slagen.

### Fase 4 — Loggen

Referentie: `reference/loggen.html`. Bestanden: `src/screens/AddFoodScreen.tsx`, `src/components/ServingsSheet.tsx`, `src/screens/LibraryScreen.tsx`.

1. Tablet: lijst links, vast paneel "Jouw keuze" rechts. De inhoud van `ServingsSheet` wordt één component die op telefoon in het uitschuifblad staat en op tablet in het paneel. *(Later vervangen door het Krachtbord in `src/components/plate/`, zie `VOORTGANG.md`.)*
2. Nieuw: `src/lib/preview.ts` — nieuw totaal, zone en tekst van de vooruitblik, met tests (past ruim, komt in let op-zone, gaat erover, dagbudget anders dan 8).
3. Label "Past" of "Samen kijken" op tegels en rijen, ook in het Heldenhandboek.

Klaar als: de vooruitblik meebeweegt met portie en product; loggen boven het budget mogelijk blijft met de rustige tekst; `verify-flow` slaagt.

### Fase 5 — Beloning

Referentie: `reference/beloning.html`. Bestand: `src/components/RewardCelebration.tsx`.

1. Tablet-variant schermvullend, gevoed door de bestaande `RewardBurst`. Toon alleen wat echt is toegekend.
2. Staat er een nieuwe kaart in `badgeQueue`, toon die in de strook en haal hem bij sluiten uit de rij, zodat `BadgeModal` niet daarna nog eens opent.
3. Sluit op tik ("Pak je buit"). Zonder tik sluit het scherm na 8 seconden.
4. De regel van één viering tegelijk blijft gelden.

Klaar als: een gewone log, de vierde stempel en een superdrankje elk de juiste kop en beloningen tonen; er nooit twee vieringen over elkaar staan.

### Fase 6 — Heldenkamer

Referentie: `reference/heldenkamer.html`. Bestanden: `AvatarRoomScreen.tsx`, `BadgeHallScreen.tsx`, `ShopScreen.tsx`.

1. Maak van het kaartenraster en de winkelrij losse componenten en toon ze op tablet samen op `/avatar`.
2. Op tablet verwijzen `/badges` en `/shop` door naar `/avatar`. Op telefoon blijven het eigen schermen.

Klaar als: kopen en aantrekken werken vanaf het samengevoegde scherm; `verify-game` slaagt.

### Fase 7 — Scanner, Eetschrift, Bliksemstad, Start

Referenties: `scanner.html`, `schrift.html`, `bliksemstad.html`, `start.html`. Bestanden: `ScannerScreen.tsx`, `NotebookScreen.tsx`, `StripMapScreen.tsx`, `OnboardingScreen.tsx`.

Vier schermen, vier pull requests. Alleen indeling en stijl; de werking blijft. Bij de scanner hergebruik je de vooruitblik uit fase 4. Bij het Eetschrift blijft de weekstreak staan waar de referentie een spaarkaart toont. Bij Start blijven e-mail en wachtwoord bestaan.

Klaar als: `verify-scanner` en `verify-flow` slagen; de terugval bij een onleesbaar etiket werkt nog.

### Fase 8 — Ouders HQ

Referentie: `reference/ouders-hq.html`. Bestanden: `SidekickDashboard.tsx`, `WeekChart.tsx`, `HistoryScreen.tsx`.

1. Tablet-indeling in twee kolommen; de tijdlijn wordt een tabel met bewerkknop per regel.
2. Budgetbalk met de grenzen van `zoneFor`.
3. Trend: kleuren en het stompje "niet gelogd" volgens `ONTWERP.md`; vierde kerncijfer erbij.
4. Nieuw: "Zelf gelogd" en "Vraagt aandacht" als pure functies in `src/lib/parentInsights.ts`, met tests.

Klaar als: bewerken, verwijderen, aftekenen, het drankje corrigeren en het diëtistenrapport nog werken; `verify-hq` slaagt.

### Fase 9 — Meldingen instellen (alleen op dit apparaat)

Referentie: `reference/meldingen.html`. Bestanden: `SettingsScreen.tsx`, `src/hooks/useAlerts.ts`.

1. De sectie Meldingen in Instellingen krijgt de schakelaars, stille uren en het maximum per dag. Bewaar ze naast de bestaande voorkeuren in `localStorage` (`hero-fuel-alert-prefs`).
2. `useAlerts` krijgt de herinnering per eetmoment (op basis van `nextUp`), respecteert stille uren en het maximum, en stuurt het kind nooit grammen.
3. Zet er eerlijk bij dat meldingen alleen komen als de app open staat. Het rooster met voorbeeldmeldingen en de lijst met apparaten uit de referentie horen bij echte push en worden nu niet gebouwd.

Klaar als: elke schakelaar aantoonbaar effect heeft; er buiten stille uren niets afgaat.

### Fase 10 — Afronding

1. Toetsenbord en schermlezer: elk scherm met Tab te doorlopen, alle icoonknoppen een label.
2. Contrast nalopen op de nieuwe kleuren.
3. Bundel: controleer dat scanner, HQ en spel nog apart geladen worden.
4. `CLAUDE.md` en `README.md` bijwerken naar de huidige staat. `verify-pwa` draaien tegen `npm run preview`.
5. Samenvatting voor Sander in `VOORTGANG.md`: wat is gebouwd, wat wijkt af, wat staat nog open.

## Later, alleen na apart akkoord

| Onderdeel | Waarom apart |
|---|---|
| Echte pushmeldingen | Vraagt een server die meldingen verstuurt, toestemming per apparaat en een geïnstalleerde app op iOS. Hoort bij het rooster en de apparatenlijst op het meldingenscherm. |
| Spaarkaart met beloning van de ouders | Nieuw gedrag: ouders stellen een beloning in voor een volle week. Vraagt een instelscherm en opslag. |
| Meedoen met alleen naam en teamcode | Verandert het inloggen; nu heeft elk apparaat een e-mailadres en wachtwoord nodig. |
| De held in het Bliksemstad-spel | De spelfiguur is een geschilderde afbeelding; die moet opnieuw getekend worden. |
| Eigen indeling voor een staande tablet | Nu valt die terug op de telefoonweergave. |

## Beslissingen voor Sander

Bouw met de standaard hieronder en meld in het implementatieplan van de fase dat de keuze nog open staat.

| Vraag | Standaard in dit plan | Fase |
|---|---|---|
| Vanaf welke tijd is welk eetmoment aan de beurt? | Ontbijt 06:00, middag 11:30, tussendoor 15:00, avond 17:00 | 3 |
| Wat staat er als iets niet meer past? | Label "Samen kijken", loggen blijft mogelijk | 4 |
| Sluit de viering vanzelf? | Op tik, anders na 8 seconden | 5 |
| Blijven de emoji bij producten in lijsten? | Ja | 4 |

## Startprompt per fase

Plak dit in een nieuwe taak in Antigravity en vul het fasenummer in:

```
Lees AGENTS.md, docs/redesign/BOUWPLAN.md en docs/redesign/ONTWERP.md.
Voer fase [N] uit het bouwplan uit, en alleen die fase.

1. Maak een branch redesign/[NN]-[naam] vanaf redesign/tablet.
2. Open de referentiebestanden van deze fase in de browser op 1194x834 en bekijk de huidige schermen op http://localhost:5173.
3. Schrijf een implementatieplan: welke bestanden je wijzigt, welke componenten je maakt, welke tests je toevoegt en welke open beslissingen je met de standaard invult. Wacht op mijn akkoord.
4. Bouw na akkoord. Houd je aan de harde regels in AGENTS.md.
5. Draai lint, build, tests en de verify-scripts van deze fase. Maak schermafbeeldingen op 1194x834 en 390x844 en zet de tablet naast de referentie.
6. Werk docs/redesign/VOORTGANG.md bij en open een pull request naar redesign/tablet. Push niet naar main.
```
