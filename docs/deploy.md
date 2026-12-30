# Hero Fuel met een gedeelde database

Zonder deze stappen bewaart elk apparaat zijn eigen dagboek. Met deze stappen
zien twee ouders en hun held op drie apparaten hetzelfde, binnen een seconde.

De app zelf staat op GitHub Pages (branch `gh-pages`,
<https://san-creator-lab.github.io/PKU-App/>). Daar verandert niets aan. Er komt
alleen een database bij: Supabase. De gratis versie is genoeg voor een gezin.

| Wie | Wat | Tijd |
| --- | --- | --- |
| Jij | Deel 1: project maken en twee gegevens kopiëren | 10 minuten |
| Wie bouwt | Deel 2: de app bouwen met die twee gegevens en live zetten | een paar minuten |
| Het gezin | Deel 3: drie apparaten aansluiten | 5 minuten |

---

## Deel 1: de database

### Stap 1. Project maken

1. Ga naar [supabase.com](https://supabase.com) en maak een account.
2. Kies **New project**. Naam: `hero-fuel`. Regio: **Central EU (Frankfurt)**, zodat
   de gegevens in Europa staan.
3. Laat een wachtwoord maken voor de database en bewaar het in je
   wachtwoordkluis. De app gebruikt het niet.
4. Zet **Automatically expose new tables** uit. Staat hij al aan, dan is dat geen
   probleem: stap 2 trekt de rechten recht.

### Stap 2. Tabellen maken

1. Open **SQL Editor** en kies **New query**.
2. Plak de hele inhoud van [`docs/setup/all-migrations.sql`](setup/all-migrations.sql).
3. Klik op **Run**. Goed is: `Success. No rows returned`.

Doe dit één keer, op een leeg project. Het bestand regelt ook wie wat mag zien.

Controleer het meteen: open nog een **New query**, plak
[`docs/setup/check-project.sql`](setup/check-project.sql) en klik op **Run**. Bij alle
14 regels hoort in de kolom `goed` **true** te staan. Dit bestand leest alleen en
verandert niets. Staat er ergens *false*, dan zegt de laatste kolom wat er is.

<details>
<summary>Liever met de Supabase CLI?</summary>

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <ref uit de project-URL>
```

```bash
npx supabase db push
```

</details>

### Stap 3. Bevestigingsmail uitzetten

Ga naar **Authentication → Sign In / Providers → Email**, zet **Confirm email**
uit en klik op **Save**. De app stuurt geen mail. Sla je dit over, dan zegt de app
het bij het aanmelden.

### Stap 4. Twee gegevens kopiëren

Uit **Project Settings → API Keys** (of de knop **Connect**):

- de **Project URL**, zoals `https://abcdefgh.supabase.co`
- de **publishable key**, die begint met `sb_publishable_`. Een oude `anon` key
  werkt ook.

Deze twee mogen in de app staan en in een chat. De toegang wordt in de database
zelf geregeld (bewijs: [`docs/rls-proof.md`](rls-proof.md)). De **secret key**
(`sb_secret_…`) en de `service_role` key zijn wel geheim: deel die nooit.

---

## Deel 2: bouwen en live zetten

De twee gegevens gaan er bij het bouwen in. Ze staan niet in de code.

```bash
VITE_SUPABASE_URL=https://<ref>.supabase.co VITE_SUPABASE_ANON_KEY=<publishable key> npm run build:pages
```

De inhoud van `dist/` gaat naar de branch `gh-pages`. Doe dat als gewone commit:
de vorige commit is dan de weg terug.

Er is ook een GitHub Action (`.github/workflows/deploy-pages.yml`). Die bouwt bij
elke push naar `main`, maar mag niets live zetten van de omgeving `github-pages`
en stopt dus met een rood kruis. Wil je die gebruiken: zet `VITE_SUPABASE_URL` en
`VITE_SUPABASE_ANON_KEY` bij **Settings → Secrets and variables → Actions**, sta
`main` toe bij **Settings → Environments → github-pages** en zet Pages op
**GitHub Actions**. Zonder die twee secrets bouwt de Action de losse versie,
zonder gedeelde database.

Controleer daarna in een privévenster of het startscherm verschijnt en of
*Nieuw team starten* een teamcode geeft.

---

## Deel 3: het gezin aansluiten

Begin bij een ouder. Open de app op elk apparaat twee keer: de eerste keer haalt
hij de nieuwe versie op, de tweede keer zie je hem.

1. **Eerste ouder, eigen telefoon.** *Start missie → Nieuw team starten*. Je krijgt
   een teamcode van zes cijfers.
2. **Held, tablet.** *Start missie → Join met teamcode → Ik ben de held*. Geen eigen
   e-mailadres? Zet `+held` in dat van een ouder: `sanne+held@voorbeeld.nl`.
3. **Tweede ouder, eigen telefoon.** *Join met teamcode → Ik ben een sidekick*.
4. Zet de app op elk apparaat op het beginscherm.

Iedereen blijft daarna ingelogd.

### Het dagboek dat er al is

Wat er tot nu toe is gelogd staat op het apparaat zelf. Zodra dat apparaat bij het
team hoort, vraagt de app: **Neem je alles mee?** Dan gaan alle logs mee, met hun
eigen dag en tijd, en ook sterren, level, kaarten, uitrusting, spellevels, eigen
producten en het brandstofbudget. Kies je *Nu niet*, dan staat het bij
**Instellingen → Team**.

Het oude dagboek blijft op het apparaat staan. Er wordt niets gewist.

Hebben twee apparaten allebei een dagboek? Dan kan een maaltijd dubbel staan. De
app zegt het als dat zo kan zijn. Een ouder haalt de dubbele weg in Ouders HQ.

### Teamcode

Een code werkt twee dagen. Daarna is het team op slot en komt er niemand meer bij.
Een ouder maakt een nieuwe code bij **Instellingen → Team**. Wie al in het team zit
heeft geen code nodig: op een nieuw toestel log je in met je eigen e-mailadres.

**Laatste stap, als alle drie de apparaten binnen zijn:** zet in Supabase bij
**Authentication → Sign In / Providers** de optie **Allow new users to sign up** uit.
Zonder deze stap kan iedereen met het adres van de app een account maken.

### Controle

- [ ] Log iets op de tablet: het staat binnen een paar seconden op beide telefoons.
- [ ] Zet een telefoon op vliegtuigstand, log iets, zet hem weer uit: het komt overal aan.
- [ ] Beide ouders zien hetzelfde brandstofbudget bij Instellingen.

---

## Goed om te weten

- **Pauze.** Een gratis project gaat na ongeveer een week zonder gebruik op pauze.
  Bij dagelijks loggen gebeurt dat niet. Na een lange vakantie klik je in het
  dashboard op **Restore project**. Loggen kan intussen gewoon: het wacht op het
  apparaat.
- **Reservekopie.** Reken bij de gratis versie niet op reservekopieën. Bewaar af en
  toe een export via **Instellingen → Dagboek exporteren**.
- **Wachtwoord vergeten.** De app heeft daar nog geen scherm voor. Zet een nieuw
  wachtwoord in de **SQL Editor** en log daarmee in:

  ```sql
  update auth.users
  set encrypted_password = extensions.crypt('het-nieuwe-wachtwoord', extensions.gen_salt('bf'))
  where email = 'jij@voorbeeld.nl';
  ```

- **Iemand uit het team.** Verwijder het account in Supabase bij
  **Authentication → Users**. Alle logs blijven staan, met *Onbekend* bij wie het
  invoerde. Doe dit alleen bij een ouder: bij het account van de held gaan ook level,
  sterren en kaarten weg.
- **Eerst uitproberen?** Dat kan met een proefteam. Daarna maak je nieuwe accounts en
  een nieuw team, en neem je het dagboek gewoon opnieuw mee vanaf het apparaat.
- **Alles wissen.** Verwijder het project in Supabase. Dan is alles weg wat daar
  stond.

## Problemen oplossen

| Je ziet | Doe dit |
| --- | --- |
| "Aanmelden staat nog niet goed" | Stap 3: zet **Confirm email** uit en meld opnieuw aan |
| "Die teamcode klopt niet" | Kijk bij een ouder in Instellingen of de code nog werkt, en maak anders een nieuwe |
| "Dat was te vaak een foute code" | Wacht een uur. Dit houdt raden tegen |
| "Geen verbinding" terwijl er internet is | Kijk of het project op pauze staat |
| Een ander apparaat ziet niets | **Database → Publications**: `supabase_realtime` hoort `food_entries`, `profiles`, `badges`, `story_progress` en `custom_foods` te bevatten. Stap 2 regelt dat |
| *NOTICE* over storage policies bij stap 2 | Alleen de foto's van etiketten worden dan niet bewaard. De rest werkt |

## Optioneel: etiketten lezen met Claude

De gewone scanner werkt op het apparaat zelf, zonder sleutel. Voor de variant met
Claude is een betaalde sleutel van Anthropic nodig:

```bash
npx supabase secrets set ANTHROPIC_API_KEY=<sleutel>
```

```bash
npx supabase functions deploy ocr-label
```

Bouw de app daarna met `VITE_OCR_PROVIDER=anthropic`.

## Zelf testen met een echte Supabase

Met Docker draait alles op je eigen computer:

```bash
npx supabase start
```

```bash
SUPABASE_KEY=<publishable key uit de uitvoer> node scripts/verify-family.mjs
```

Dat script speelt een heel gezin na: twee telefoons en een tablet met een oud
dagboek. Richt het nooit op het project van het gezin, want het maakt accounts aan.

Een wijziging in de tabellen gaat altijd via een nieuw bestand in
`supabase/migrations/`, gevolgd door `npm run gen:sql` en `npm run db:test`.
