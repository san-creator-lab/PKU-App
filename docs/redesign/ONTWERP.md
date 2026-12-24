# Hero Fuel — ontwerpspecificatie tablet (richting A · Stripboek)

Het ontwerp is gemaakt op 1194×834 px (iPad 11 inch, liggend). De referentiebestanden in `reference/` zijn losse HTML-pagina's met inline styles. Neem maten daaruit over; dit document legt de regels erachter vast.

| Scherm | Route | Referentie | Bestaand scherm |
|---|---|---|---|
| Start | onboarding (geen route) | `reference/start.html` | `OnboardingScreen.tsx` |
| Basis | `/` | `reference/basis.html` | `HeroDashboard.tsx` |
| Loggen | `/add` | `reference/loggen.html` | `AddFoodScreen.tsx`, `components/plate/` |
| Heldenscanner | `/scan` | `reference/scanner.html` | `ScannerScreen.tsx` |
| Beloning | viering (geen route) | `reference/beloning.html` | `RewardCelebration.tsx` |
| Heldenkamer | `/avatar` | `reference/heldenkamer.html` | `AvatarRoomScreen.tsx`, `BadgeHallScreen.tsx`, `ShopScreen.tsx` |
| Mijn Eetschrift | `/schrift` | `reference/schrift.html` | `NotebookScreen.tsx` |
| Bliksemstad | `/strip` | `reference/bliksemstad.html` | `StripMapScreen.tsx` |
| Ouders HQ | `/hq` | `reference/ouders-hq.html` | `SidekickDashboard.tsx` |
| Meldingen | `/settings` (deel) | `reference/meldingen.html` | `SettingsScreen.tsx`, `useAlerts.ts` |

Alle cijfers, namen en tijden in de referentie zijn voorbeelddata. Echte data komt uit de store.

## 1. Kleuren

| Token | Hex | Gebruik |
|---|---|---|
| paper | `#FFF8DC` | Achtergrond heldenmodus, met stippenraster `radial-gradient(#EBD8A0 1.4px, transparent 1.4px)` op 14 px |
| paper-warm | `#FEF2C5` | Zachte vlakken binnen een paneel |
| paper-calm | `#FFFBEA` | Achtergrond oudermodus, zonder raster |
| ink | `#141414` | Tekst, randen, harde schaduwen, zijbalk |
| white | `#FFFFFF` | Panelen |
| comic-yellow | `#FFD60A` | Hoofdaccent, actieve keuze, kaart "Nu aan de beurt" |
| comic-red | `#D92B2A` | Vlakken met witte tekst (hoofdknop, streak). Vervangt `#E62E2D`, dat met wit te weinig contrast heeft |
| red-text | `#B3201F` | Rode tekst op wit of papier |
| comic-green | `#2ECC71` | Gevuld, gehaald, binnen budget |
| green-text | `#136B37` | Groene tekst op wit |
| comic-blue | `#00A8E8` | Speelbeurten, superdrankje, zeldzaamheid "gewoon" licht: `#BFE8F9` |
| blue-soft | `#D9F2FC` | Drankje-knop |
| comic-purple | `#8B5CF6` | Zeldzaamheid "zeldzaam" |
| night | `#1D243B` | Donker podium achter de held; ook de staaf "erboven" in de trend |
| night-ray | `#2A3358` | Stralen op het podium |
| night-deep | `#0C1020` | Schaduw onder de gele zon op het podium |
| zone-warn | `#FFEBC9` | Tint van blokje 7 (let op-zone), nog leeg |
| zone-full | `#FBD3D2` | Tint van blokje 8 (bijna vol), nog leeg |
| orange | `#FF9F1C` | Vooruitblik in de let op-zone, streakvlam |
| muted | `#5C5340` | Bijschriften op wit en papier |
| line-soft | `#D8CFB4` | Scheidingslijnen in tabellen (oudermodus) |
| locked | `#8A8472` | Rand van vergrendelde of al gedane keuzes |

Kleur draagt nooit alleen de betekenis: gevuld en leeg verschillen ook in helderheid, "niet gelogd" is een gestippelde rand, "vandaag" is gestreept.

## 2. Typografie

- Koppen en grote cijfers: **Barlow Condensed**, 900 cursief, hoofdletters, regelhoogte 1. In oudermodus voor cijfers 800 recht.
- Lopende tekst en labels: **Nunito** 700–900.
- Eetschrift: het bestaande handschrift (`font-handwriting`, Caveat). De referentie gebruikt Patrick Hand als stand-in; houd Caveat aan.

| Rol | Maat |
|---|---|
| Schermtitel (h1) | 34 px |
| Paneeltitel (h2) | 26 px |
| Groot cijfer op Basis | 56 px; streak 68 px; viering 120 px |
| Knoptekst hoofdactie | 26–32 px Barlow |
| Itemtitel | 14–15 px Nunito 900 |
| Bijschrift | 12–13 px Nunito 700–800 |
| Klein label in hoofdletters | 11–12 px Nunito 900, letterafstand 0,06em |

Nooit kleiner dan 11 px.

## 3. Vorm

- Paneel heldenmodus: wit, rand 3 px ink, hoekradius 14 px, schaduw `6px 6px 0 #141414`, binnenmarge 16–22 px.
- Paneel oudermodus: wit, rand 2 px ink, radius 12 px, schaduw `3px 3px 0 #141414`. Geen gedraaide elementen.
- Knoppen en tegels: rand 3 px (klein 2,5 px), radius 8–12 px, schaduw `3px 3px 0` tot `5px 5px 0`. Ingedrukt: 2 px meeschuiven en schaduw kleiner (bestaat al in `.btn-hero`).
- Speelse kanteling van −8° tot +10° alleen op stempels, het levelvakje, kaarten en labels. Nooit op tekstblokken.
- Schermmarge 24 px boven en onder, 28 px links en rechts; tussenruimte tussen panelen 16–20 px.

## 4. Schil

**Heldenmodus** (`basis.html`): zijbalk links, 96 px breed, ink. Van boven naar beneden: logo (rood vakje met bliksem, −6°), Basis, Loggen (geel vakje 72×72, −3°, altijd de opvallendste), Held, en onderaan Ouders met een slotje en gestippelde rand. Actief item: wit vlak met rode schaduw `3px 3px 0 #D92B2A`.

**Oudermodus** (`ouders-hq.html`): zelfde zijbalk, andere inhoud: Vandaag, Historie, Handboek, Meldingen, Instellen, en onderaan een gele knop "Naar held". Logo is een geel vakje met open slot.

Onder de breakpoint `lg` blijft de bestaande onderbalk.

## 5. Componenten

**Brandstofmeter (`FuelCells`)** — acht blokjes naast elkaar, elk één brandstofpunt. Volledig gevuld is groen; een deels gevuld blokje vult van links; blokje 7 en 8 hebben leeg een tint (zone-warn, zone-full). Elk blokje toont zijn nummer linksonder. Bij een ander dagbudget dan 8: toon `Math.ceil(limit)` blokjes en laat de tinten de zones van `zoneFor` volgen. Varianten: groot (64 px hoog, Basis), klein (40 px, vooruitblik).

**Vooruitblik** — de kleine meter met wat er al is (effen) en wat erbij komt (schuin gestreept, `repeating-linear-gradient(135deg, …)`). De streepkleur is de kleur van de zone waarin het kind uitkomt: groen, oranje of rood. Erboven "Daarna zit je op" met het nieuwe totaal.

**Label "Past"** — groen labeltje bij een product als `totaalVandaag + brandstofVanPortie <= dagbudget`. Past het niet, dan een neutraal labeltje "Samen kijken" (wit, ink-rand). Nooit rood, nooit geblokkeerd.

**Kaart "Nu aan de beurt"** — gele kaart op Basis. Links: label, het eetmoment in grote letters, één regel motivatie, rode knop "Log [moment]". Rechts achter een verticale lijn: "Dagstempels" met teller, vier stempels (ontbijt, middag, tussendoor, avond) en de knop voor het superdrankje. Zie hoofdstuk 7 voor welke toestand wanneer geldt.

**Stempel** — rondje van 40–56 px, rand 3 px. Gehaald: groen met vinkje, licht gekanteld. Open: wit met gestippelde rand.

**Missierij** — icoonvakje 40 px, titel en omschrijving, rechts de status: knop "Pak +N" (geel) als de missie klaar is om te innen, "Binnen" met vinkje, of de voortgang "0 van 1".

**Streakkaart** — rood vlak, wit cijfer, zeven rondjes voor de week (geel is compleet, wit gestippeld is vandaag, donkerrood is nog niet), voortgang naar de volgende kaart, schilden.

**Heldenpodium** — night-vlak met stralen, gele zon (cirkel met ink-rand), de held erop, tekstballon rechtsboven, gele strook onderaan.

**Held** — `public/assets/hero/loek-held.svg` (225×350). Gezicht en haar staan één keer in `src/lib/heroFace.ts`: donkerblond haar met een scheiding opzij en een lange lok over het voorhoofd, grijsgroene lachogen, twee nieuwe voortanden met ruimte ertussen, blosjes. De svg, de figuur op het scherm en het 3D-hoofd komen daaruit. Vervangt in de interface de afbeelding `flits-hero`. De spelfiguur in het Phaser-spel blijft ongewijzigd.

**Verzamelkaart** — 106×150 px, bovenvlak in de kleur van de zeldzaamheid met icoon, daaronder naam en zeldzaamheid. Vergrendeld: grijs-beige vlak met een geel vraagtekenvakje en de voorwaarde in plaats van de zeldzaamheid. Nieuw: rood label "NIEUW", licht gekanteld.

**Oudertabel** — gewone `<table>` met kolommen Tijd, Moment, Wat, Door, Eiwit, Phe en een bewerkknop; totaalregel in `<tfoot>`.

**Budgetbalk (ouders)** — één balk met groene vulling tot het totaal, gestippelde grenzen op 75% en 87,5% met de bijbehorende tinten, en de gramwaarden eronder.

**Schakelaar** — `<button role="switch">`, 56×30 px zichtbaar, raakvlak 44 px hoog. Aan: groen met bolletje rechts. Uit: wit met donker bolletje links.

## 6. Schermen

### Basis
Kop (60 px): levelvakje, "Hoi [naam]!", XP-balk; rechts drie vakjes: streak, speelbeurten, sterren. Daaronder twee kolommen: links 392 px (podium 478 px hoog, daaronder de kaart van het stripavontuur), rechts de rest (brandstofmeter 204 px, "Nu aan de beurt" 188 px, onderaan dagmissies naast de streakkaart van 250 px breed).

De tekstballon volgt de bestaande `STATE_MESSAGES`. De link "Mijn schrift" gaat naar `/schrift`, "Speel" naar `/strip`.

### Loggen
Links (640 px): vier manieren (Scan etiket, Zoek, Maaltijd, Zelf invullen), zoekveld, "Mijn powerfoods" als drie tegels, "Laatst gebruikt" als rijen. Rechts een vast paneel "Jouw keuze": product, hoeveel (min, plus en snelkeuzes ½, 1, 1½, 2), welke missie (al gestempelde momenten zijn grijs met vinkje maar blijven kiesbaar), de vooruitblik, en de rode knop "Loggen!" met eronder wat het oplevert.

Zolang er niets gekozen is, toont het rechterpaneel een lege toestand: "Kies iets uit de lijst" met de huidige meter.

### Heldenscanner
Links het camerabeeld op een night-vlak met gele hoekhaken, keuze Streepjescode of Etiket, lamp, "Upload foto" en de ronde scanknop. Rechts het resultaat: naam, waarde per 100 g, hoeveel het kind eet (gram, min en plus), de omgerekende brandstof met vooruitblik, "Loggen!" en de link "Klopt het niet? Vul het zelf in". Bij een scan onder de betrouwbaarheidsgrens blijft de bestaande terugval gelden ("Mijn scanner heeft hulp nodig!").

### Beloning
Schermvullend night-vlak, geen zijbalk. Links de held op de gele zon. Rechts: label met wat er gelogd is, "Ka-boem!", de vier stempels (de nieuwe krijgt een ring), drie beloningsvakjes (XP, sterren, speelbeurt), een strook met een nieuwe kaart en de volgende stap, en de knoppen "Pak je buit" en "Bekijk je kaart". Onderaan een gele strook met de XP-balk, waarin de winst in rood is aangegeven.

De koptekst hangt af van wat er gebeurde: alle vier de stempels vol, een gewone log ("Brandstof gelogd"), of een superdrankje. Toon alleen beloningen die echt zijn toegekend.

### Heldenkamer
Links het podium met vijf gear-vakjes rond de held (pak, masker, cape links; maatje en aura rechts; een leeg vakje is gestippeld met een plus) en daaronder het levelpaneel met de eerstvolgende drie ontgrendelingen uit `AVATAR_STAGES`. Rechts het kaartenboek (raster van vijf kolommen, teller, voortgangsbalk, legenda) en daaronder de winkel (vier items per rij, knop "Koop · prijs").

### Mijn Eetschrift
Links de schriftpagina: ringband, blauwe lijntjes, rode kantlijn, datum, per eetmoment een regel met een stempel, een regel in rood van "de juf", en onderaan vorige en volgende dag. Rechts de streak van deze week en "Terugbladeren". De knop "Cijfers voor ouders" bestaat al en blijft.

De spaarkaart met een ouderbeloning uit de referentie hoort bij de latere onderdelen (zie bouwplan). Toon tot die tijd de bestaande weekstreak.

### Bliksemstad
Links de kaart van het actieve hoofdstuk: vijf levels als route (het speelbare level is geel met ring, vergrendelde levels donker met slotje, de eindbaas rood met zijn afbeelding), de held staat op het huidige level. Rechts het eerstvolgende level met de knop "Speel · 1 beurt" en de lijst van zes hoofdstukken. Inhoud komt uit `src/game/content/season-1.json`.

### Start
Links een night-vlak met het woordmerk, de slogan en de held. Rechts de stappen, "Join het team", twee rolkeuzes, naam en de zescijferige teamcode als zes vakjes. De velden e-mail en wachtwoord uit de huidige onboarding blijven bestaan; zet ze in een volgende stap in dezelfde stijl.

### Ouders HQ
Links: het paneel Vandaag (totaal in gram en mg Phe, zone, budgetbalk, tabel, "Dag aftekenen" met uitleg), daaronder Aminozuurmengsel en "Zelf gelogd". Rechts: Trend (staven per dag, grenslijn op het dagbudget, keuze 7, 14 of 30 dagen, vier kerncijfers) en "Vraagt aandacht".

### Meldingen
Links "Het ritme van een schooldag": voorbeeldmeldingen op tijd, met onderscheid tussen meldingen naar de held (papier, rood icoon) en naar ouders (wit, donker icoon). Rechts de regels als schakelaars, stille uren, het maximum per dag voor de held, en de apparaten in het team.

## 7. Regels achter het ontwerp

**Welk eetmoment is aan de beurt** (voorstel, laat bevestigen):

1. Neem het eerste nog niet gelogde moment waarvan het tijdvak is begonnen: ontbijt vanaf 06:00, middag vanaf 11:30, tussendoor vanaf 15:00, avondeten vanaf 17:00.
2. Is alles tot nu toe gelogd en staat er nog een superdrankje open, dan is het drankje aan de beurt.
3. Is alles gelogd, dan toont de kaart "Alles binnen voor vandaag!" zonder logknop.

**Vooruitblik:** `nieuwTotaal = totaalVandaag + brandstofPerPortie × porties`. De zone volgt uit `zoneFor(nieuwTotaal, dagbudget)`. Tekst: binnen budget "Past! Daarna nog X over."; erboven "Dit gaat over je tank. Kijk even samen met papa of mama." Loggen blijft altijd mogelijk.

**Zelf gelogd (ouders):** aandeel van de logs van deze week waarbij `logged_by` het profiel van de held is.

**Vraagt aandacht (ouders):** het eetmoment dat aan de beurt is en nog open staat; openstaande superdrankjes; dagen in de laatste zeven die niet compleet en niet afgetekend zijn.

**Trend:** een dag binnen budget is groen, erboven is night, zonder log een gestippeld stompje, vandaag gestreept. Het vierde kerncijfer "niet gelogd" telt de dagen zonder log in de gekozen periode.

## 8. Tekst

- Kort, actief, je-vorm. Stripkreten in hoofdletters alleen in tekstballonnen en op de viering.
- Bestaande namen blijven: brandstof, missie, stempel, sterren, speelbeurten, superdrankje, sidekick, Heldenhandboek, Kaartenboek, Heldenwinkel.
- Getallen met een komma: 3,1.
