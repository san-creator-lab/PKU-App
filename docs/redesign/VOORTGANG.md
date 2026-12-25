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

## Bliksemvlucht — het 3D-spel (afgerond)

Dit stond niet in het bouwplan. Sander vroeg om een spel dat een kind van 9 echt graag speelt, op het niveau van zijn eigen 3D-spel. Het staat op de route `/vlucht` en als grote kaart op de Basis.

- **De wereld:** Bliksemstad in 3D, getekend als strip: inktlijnen, rasterpunten, een eigen kleur per wijk. Alles komt uit code; er zijn geen gekochte of geleende beelden.
- **Het spel:** 30 missies in 6 wijken (races, reddingen, een achtervolging, foto’s, lampen aansteken en per wijk een eindbaas), 90 bliksems, vrij vliegen met 24 stripplaatjes, elke dag een dagvlucht, een duel voor twee op één scherm, een fotostand en een herhaling als film.
- **Koppeling met loggen:** wat vandaag gelogd is, zet krachten aan. Zonder logs kan het kind gewoon spelen. Vliegen kost geen speelbeurt.
- **Speeltijd:** de daglimiet uit de instellingen telt voor dit spel en het stripavontuur samen.
- **Beloning:** sterren en XP alleen voor nieuwe bliksems of een nieuw record, dus herhalen is leuk maar levert geen berg sterren op.
- **Opslag:** voortgang loopt via `finishFlight` in de bestaande tabel `story_progress` (seizoen `s2`). Geen schemawijziging. Werkt ook zonder internet.
- **Nieuw pakket:** `three` (MIT). Het laadt pas als het kind het spel opent (145 kB gecomprimeerd).
- **Check:** `verify-flight.mjs` (12/12) vliegt een hele missie en een heel duel uit. Daarnaast vliegen unittests alle missies na.

## Fase 4 — Loggen (afgerond)

- Tabs Zoeken, Favorieten, Zelf en Combi met één gedeeld keuzepaneel: vast op de tablet, een schuifblad op de telefoon. De tank laat vooraf zien wat er na deze keuze over is.
- Labels "Past" en "Samen kijken" op elke tegel. Loggen wordt nooit geblokkeerd.
- Getekende producten in plaats van emoji. `src/lib/preview.ts` rekent de vooruitblik en de echte beloning uit, met tests.
- Op de telefoon staat "Loggen!" vast boven de menubalk. Eerst viel de knop daar half achter.
- **Fout hersteld:** 7,8 + 0,2 werd door afronding gelezen als boven de 8.

## Fase 5 — Beloning (afgerond)

- Schermvullende viering die alleen toont wat echt verdiend is, met de nieuwe kaart en de kracht die in het spel aanging. Sluit op een tik of na 8 seconden.
- Kristal, bonuskist, level omhoog en ochtendrapport zijn getekend en lopen door één wachtrij: nooit twee vensters tegelijk.

## Fase 6 — Heldenkamer (afgerond)

- Paspodium: tik op een winkelstuk en de held heeft het aan, vóór het kopen. Pak, cape, masker en maatje zijn echt getekend op de figuur.
- De tablet toont held, kaartenboek en winkel samen. De telefoon houdt aparte schermen; de routes `/badges` en `/shop` bestaan nog.

## Fase 7 — Scanner, Eetschrift, Bliksemstad, Start (afgerond)

- **Fout hersteld:** Safari heeft geen streepjescodelezer, dus op een iPad kon de scanner nooit een code lezen. Er zit nu een eigen EAN-lezer in, live en vanaf een foto.
- Eetschrift met lijntjespapier, stempels en terugbladeren. Stadskaart met vijf haltes per wijk. Start met zes vakjes voor de teamcode.

## Fase 8 — Ouders HQ (afgerond)

- Dagtabel met tijd, moment, wie logde, gram eiwit en mg Phe. Elke regel is aan te passen.
- Trend over 7, 14 of 30 dagen. Tik op een dag om die te openen, aan te vullen of af te tekenen.
- "Vraagt aandacht": wat nog openstaat, met één knop om het te regelen.
- Diëtistenrapport om te printen of als PDF te bewaren.
- `recharts` is verwijderd; de staafjes zijn eigen knoppen, zodat ze ook met een schermlezer werken.
- **Fout hersteld:** een dag later aftekenen of aanvullen telde niet mee voor de streak, terwijl het scherm dat wel beloofde. `isCompleteLogDay` is niet veranderd.

## Fase 9 — Meldingen en instellingen (afgerond)

- Per apparaat: herinnering per eetmoment, streak-redder, budget bijna vol, budget vol, weekoverzicht, stille uren en een maximum per dag. Meldingen voor het kind bevatten nooit grammen of "eiwit".
- Het scherm zegt eerlijk dat de app open moet staan. Echte pushmeldingen vragen een server en blijven op de lijst "later".
- De regels staan in `src/lib/alerts.ts`, met tests.

## Fase 10 — Afronding (afgerond)

- **Toetsenbord en schermlezer:** elk scherm is met Tab te doorlopen, met zichtbare rand en een naam bij elke knop.
- **Contrast en raakvlakken:** met axe gemeten op telefoon en tablet, nul meldingen. Raakvlakken minstens 48 px, tekst minstens 11 px.
- **Vastgelegd:** `verify-screens.mjs` herhaalt dit alles op elk scherm (335 controles) en let ook op de taal voor het kind.
- **Fuel Rush en Astro Sprong** zijn opnieuw getekend; je eigen held doet nu mee, met wat je kocht. **Fout hersteld:** Astro Sprong liep op een 120 Hz-tablet twee keer zo snel.
- **Bundel:** 3D-spel, stripspel, scanner, HQ en eetschrift laden apart. Het startscherm haalt geen spelcode op.
- `CLAUDE.md`, `README.md` en `AGENTS.md` zijn bijgewerkt.

### Loggen op slecht internet

Tijdens het testen kwamen fouten boven die in het dagelijks gebruik logs hadden kunnen kosten. Allemaal hersteld en getest met een nagebootste Supabase (`verify-cloud.mjs`, 14/14):

- Een log kon verdwijnen als de verbinding wegviel terwijl het apparaat dacht online te zijn, of als de sessie verlopen was. Nu blijft hij staan en gaat hij later alsnog weg.
- Wat wacht, wordt elke 15 seconden opnieuw geprobeerd. Eerst gebeurde dat alleen bij opnieuw openen.
- Zonder internet opende de app met het inlogscherm. Nu opent hij met de laatst bekende stand. Daarvoor bewaart het apparaat een kopie van de gezinsgegevens; uitloggen wist die kopie.
- Bij snel achter elkaar tikken kon een oude serverreactie een nieuwere actie terugdraaien.
- Een tablet die open blijft staan, springt om middernacht naar de nieuwe dag.

## Loggen, tweede ronde (afgerond)

### Kind: het Krachtbord

- Alles gaat eerst op een bord. Eén keer "Loggen!" en het hele eetmoment staat erin, met één viering.
- **Eén zin is genoeg:** "2 boterhammen met jam en 60 g komkommer". Werkt zonder internet, met spelfouten en met de microfoon van het toetsenbord.
- Bovenaan staat wat het kind op dit moment van de dag meestal eet, met de hoeveelheid van de vorige keer.
- Een weegschaal met grote toetsen, en in het schrift "½ op" als er iets overblijft.
- **"Foutje?"** haalt het bord én de beloning terug. Zo levert fout loggen en opnieuw doen niets extra op.

### Ouders: `/hq/log`

- Elke dag en elk eetmoment, met exacte grammen en mg Phe. Alles is terug te draaien.
- **Klaarzetten:** een maaltijd voor straks of de rest van de dag. Die staat meteen bij het kind klaar en is dan één tik.
- **Eén pan voor iedereen:** vul de ingrediënten in, weeg de pan en de portie. De app rekent de rest uit.
- **Eigen maaltijden** met een naam, ook zichtbaar voor het kind.
- **Even nakijken:** dubbele logs, vreemde hoeveelheden en gewoon brood waar het altijd eiwitarm brood is.

### Keuzes die ik heb gemaakt

- **Nooit stil gokken.** "Kaas" werd eerst zonder vraag plantaardige kaas met 0 gram. Nu vraagt de app welke kaas, behalve als het kind altijd dezelfde eet. De gewone soort uit de landelijke voedingslijst staat ernaast.
- **Eén rustige vraag, nooit een verbod.** Kiest het kind een product met veel meer eiwit dan het gebruikelijke, dan staat het gebruikelijke eronder om te wisselen. "Klopt, loggen!" mag altijd.
- **Extra producten op één bord** geven een kleine bonus tot en met twee stuks. Een bord blijft één log, dus opsplitsen loont niet.
- Klaargezette en eigen maaltijden staan in het profiel van de ouder. Er is geen databasewijziging nodig.
- `ServingsSheet.tsx` is weg; het Krachtbord doet dat werk nu.

### Fouten hersteld

- "Boterham" werd als boter herkend, dus de controle op gewoon brood sloeg hem over.
- Heel snel op "Foutje?" tikken gooide het bord alsnog leeg.
- De knop "Pak je buit" viel op een telefoon deels buiten beeld bij een volle beloning.
- Meldingen lagen over knoppen in een open blad.

### Controles

`verify-log.mjs` is nieuw en loopt beide kanten helemaal door op telefoon en tablet, met axe, raakvlakken en kindertaal in elk open blad.

## De held en de export

### De held

- Nieuw gezicht en haar, één keer getekend in `src/lib/heroFace.ts`. De figuur, `loek-held.svg` en de 3D-held gebruiken dezelfde vormen, een test bewaakt dat.
- Het vizier is doorzichtig, dus de ogen lachen mee. Wenkbrauwen horen er nu bij, ook in 3D: omhoog bij schrik, omlaag bij concentratie.
- De strippagina's en de grote plaat van Bliksemvlucht zijn opnieuw gemaakt met de nieuwe held.
- Met akkoord van Sander loopt de nieuwe held nu ook door het Phaser-spel, met het pak, de cape en de helm uit de winkel. Grootte en botsvlak zijn gelijk gebleven. `flits-hero.webp` is weg.
- In dat spel vielen op een computer stukken van elke scheve figuur weg (een afrondingsfout in Phaser). Hersteld met `maxTextures: 1`; op telefoon en iPad deed Phaser dat al.

### Dagboek exporteren

- Eén blad, te openen vanuit HQ, Geschiedenis en Instellingen: 7, 14, 30 of 90 dagen of zelf een periode kiezen.
- **PDF:** een bladzijde met cijfers, grafiek per dag, gemiddelde per eetmoment en de producten met het meeste eiwit. Daarna elke dag met tijd, hoeveelheid, eiwit en Phe, of alleen dagtotalen. Met ruimte voor een opmerking.
- **Excel:** drie tabbladen met echte datums en getallen. **CSV:** een kale lijst voor andere programma's.
- Delen via het deelmenu, bewaren of printen. Het werkt zonder internet en het bestand gaat nergens heen tot de ouder het deelt.
- Vervangt het diëtistenrapport en de oude CSV-knop.

### Fout hersteld

- De server geeft hooguit 1000 regels per keer. Een export over een jaar miste daardoor stil de laatste maanden. `listEntries` haalt nu alles op en `verify-cloud` controleert dat met 2300 regels.
- "14 dagen" in Geschiedenis liet 15 dagen zien.

### Samenvatting voor Sander

**Gebouwd:** alle fasen 4 tot en met 10, het 3D-spel en de reparaties aan het loggen.

**Wijkt af van het plan:**

- Er is een spel bijgekomen met een nieuw pakket (`three`). `recharts` is eruit. `axe-core` is erbij, alleen voor de tests.
- Productnamen als "Eiwitarm brood" staan wel in het handboek van het kind, omdat het zo op de verpakking staat.
- Oude onderdelen die nergens meer gebruikt worden, staan er nog: `PotionTracker`, `StreakFlame`, `DiaryStampCard`, `PowerMeter`, `ChallengeCard`.

**Nog niet getest, want dat kan alleen bij jou thuis:**

- De snelheid van het 3D-spel op de echte iPad. Het spel meet zelf en kiest een lichtere stand als dat nodig is.
- De camera en de lamp van de iPad bij het scannen, het geluid en systeemmeldingen.
- De gedeelde database op een echt Supabase-project op internet. Lokaal is alles getest met een echte Supabase (zie hieronder).
- Zoeken op streepjescode bij Open Food Facts; die site was tijdens het bouwen niet bereikbaar.

**Open keuzes (nu met de standaard uit het plan):** de begintijden van de eetmomenten, het label "Samen kijken", de viering die na 8 seconden sluit, en emoji die bij producten mogen blijven.

## Eén dagboek voor het hele gezin

Twee ouders op hun eigen telefoon en de held op de tablet, met dezelfde logs.

### Gebouwd

- **Database klaar voor een nieuw Supabase-project.** Nieuwe projecten geven tabellen niet meer vanzelf vrij; de rechten staan nu in de migratie. Zonder die stap had de app niets kunnen lezen.
- **Niemand raakt sterren kwijt.** Elk apparaat schreef altijd de hele held weg. Een ouder zonder internet kon zo de sterren van een halve middag spelen wissen. Nu gaat alleen de verandering mee en telt alles op, ook drie apparaten tegelijk.
- **Teamcode die verloopt.** Twee dagen geldig, daarna op slot. Een ouder maakt een nieuwe bij Instellingen. Te vaak een foute code: een uur wachten.
- **Het oude dagboek gaat mee.** Logs met hun eigen dag en tijd, sterren, level, kaarten, uitrusting, spellevels, foto's en records van het spel, eigen producten, benoemde maaltijden en het budget. Het origineel blijft op het apparaat.
- **De verbinding herstelt zichzelf.** Na slapen of slecht internet haalt een telefoon alles op wat er intussen is gelogd.
- Nagekeken door de ene ouder is nagekeken voor allebei.

### Controles

`verify-family.mjs` is nieuw: twee telefoons en een tablet op een echte Supabase, 41 controles. Met de oude manier van opslaan telden bij twaalf logs tegelijk maar 40 van de 160 punten; nu alle.

### Nodig van Sander

Een gratis Supabase-project (`docs/deploy.md`, deel 1) en akkoord om live te gaan.
