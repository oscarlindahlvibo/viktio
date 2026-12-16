# Viktio

Viktnedgång, nutrition och träning – en webbapp och en iOS-/Android-app som delar samma kodbas.

- **Frontend:** Vite + React + TypeScript, Tailwind, shadcn/ui, React Router
- **Backend:** Supabase (Postgres, Auth, Edge Functions)
- **Mobil:** Capacitor 7 (iOS via Swift Package Manager, Android via Gradle)

## Kom igång

```bash
npm install
cp .env.example .env   # fyll i VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY
npm run dev            # http://localhost:5173
```

## Funktioner

- **Poäng:** personlig dagsbudget utifrån kaloribehov (`src/lib/health.ts`), veckopool måndag–söndag, poäng per livsmedel enligt `src/lib/points.ts`.
- **Aktivitetspoäng:** träning räknas om till kcal med MET × vikt × tid och ger halva matens poängtakt, max 12 poäng per dag (`src/lib/activity.ts`).
- **Apple Hälsa / Health Connect:** steg och vikt synkas vid appstart; steg över 6 000 per dag ger poäng (`src/lib/health-sync.ts`).
- **Träning:** program, pass med set/reps/vikt, vilotimer, viktförslag och personliga rekord (`src/lib/training.ts`).
- **Livsstil:** vatten, sömn, humör, stress, steg, vanor med streaks, kroppsmått och en livsstilspoäng 0–100 (`src/lib/lifestyle.ts`).
- **Påminnelser:** lokala notiser i apparna, inga push-nycklar behövs (`src/lib/reminders.ts`).
- **Integritet:** samtycke vid registrering, dataexport och radering av konto (`src/lib/privacy.ts`, funktionen `delete-account`).

## Tester

```bash
npm test
```

## Lokal utveckling med egen databas

Med Docker igång startar en lokal Supabase med alla migreringar:

```bash
npx supabase start
```

Peka sedan appen mot den med en `.env.development.local` (`VITE_SUPABASE_URL=http://127.0.0.1:54321` och anon-nyckeln som `supabase status` visar).

## Supabase

Databasschema och seed-data finns i `supabase/migrations`. API:t ligger som Edge Functions i `supabase/functions`:

| Funktion        | Vad den gör                                                          |
| --------------- | -------------------------------------------------------------------- |
| `food-search`   | Söker livsmedel i Open Food Facts på namn (`q`) eller streckkod (`barcode`) |
| `import-recipe` | Importerar privata recept från HTTPS-URL (`url`) och matchar ingredienserna. Köket-import och namnsökning (`query`) är pausade (403) |
| `match-recipes` | Matchar om ingredienser mot livsmedel (`recipe_id` eller `all`, valfritt `rematch`). Kräver service role-nyckeln |

### Egen server (vibo-server)

Viktio kör en egen självhostad Supabase-stack på `vibo-server` i `~/viktio/supabase` (Docker Compose-projekt `supabase-viktio`). Publik adress: `https://supabase.viktio.vibogruppen.se`.

| Del          | Port (endast 127.0.0.1) |
| ------------ | ----------------------- |
| API-gateway  | 38000                   |
| Postgres     | 35432 (session), 36543 (transaction) |

Hemligheter ligger i `~/viktio/supabase/.env` på servern. Nginx-konfigurationen finns i `~/viktio/nginx/`.

Webbappen körs på `https://viktio.vibogruppen.se` från containern `viktio-web` (`~/viktio/web`, port 25180). Driftsätt en ny version:

```bash
npm run build && rsync -a --delete dist/ vibo-server:viktio/web/dist/
```

Uppdatera Edge Functions:

```bash
tar cf - -C supabase/functions _shared food-search import-recipe | ssh vibo-server 'cd ~/viktio/supabase/volumes/functions && tar xf - && docker restart supabase-viktio-edge-functions'
```

### Livsmedel och receptpoäng

Livsmedelsverkets livsmedelsdatabas (~2 600 livsmedel) importeras med `scripts/livsmedelsverket.mjs`. Importen uppdaterar näringsrader per importerad post och bevarar deras ID; andra poster raderas inte. Saknade, negativa och ogiltiga värden blir `NULL` (kräver migration 0009), medan verkliga nollor bevaras. Kör SQL-utskriften i en transaktion. Importen kan köras om när Livsmedelsverket uppdaterar sina data:

```bash
node scripts/livsmedelsverket.mjs fetch lmv.json
node scripts/livsmedelsverket.mjs sql lmv.json | ssh vibo-server 'docker exec -i supabase-viktio-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction'
```

Nollpoängsvaror sätts konservativt i skriptet (`categorize`): ren frukt, grönsaker, baljväxter, fisk, ägg, mager fågel och mager naturell yoghurt.

Importerade recept får sina ingredienser tolkade ("2 dl havregryn" → 70 g) och matchade mot livsmedel i `supabase/functions/_shared/ingredients.ts`, med fuzzy-sökning i databasfunktionen `match_food`. Poängen räknas av `food_points_100g`, som följer samma formel som `src/lib/points.ts`. Nollställda koefficienter respekteras och näringsvärden normaliseras med `per_amount`; 100 kcal per 50 g ger 6 poäng per 100 g med v1:s kalorivikt. Koefficienterna och nollpoängsreglerna är oförändrade.

Ingrediensvikterna är uppskattningar: vätskor cirka 100 g/dl, mjöl 60 g/dl, socker och okokt ris 85 g/dl, havregryn 35 g/dl. Okända volymmått använder vattendensitet (1 g/ml); okända styckmått använder 100 g och flaggas som uppskattade. Burk tonfisk uppskattas till 120 g avrunnen vikt, tomater/kokosmjölk till 400 g och bönor/kikärtor/majs till 230 g avrunnet. Angiven vikt och `à`-mängder går före dessa schabloner. Tillstånd som kokt, okokt och torr bevaras i sökningen.

Import via `import-recipe` kräver inloggning och sparar `created_by` samt `visibility = 'private'`. Köket.se (inklusive underdomäner) och den tidigare Köket-namnsökningen svarar 403 med `Import från Köket är pausad.`. Andra källor kan importeras om sidan innehåller ett Schema.org-recept i JSON-LD. Hämtningen tillåter enbart HTTPS/443, kontrollerar alla DNS-adresser och varje omdirigering (högst tre), låser anslutningen till en kontrollerad IP-adress med vanlig TLS-certifikatkontroll och begränsar tiden till 10 sekunder och kroppen till 2 MiB. Komprimerade svar nekas om servern inte respekterar `Accept-Encoding: identity`. Vid ingrediens- eller RPC-fel tas det nyskapade receptet bort; även fel vid borttagningen rapporteras.

Migration 0009 döljer befintliga Köket-recept och gör ägda importer privata. Anonyma ser offentliga recept, inloggade även sina egna och administratörer alla. Ingredienser och sparade receptlänkar följer synligheten; andra användares privata dagboks-/planrader förblir skyddade av sina ägarpolicyer. `unmatched_count` räknar ingredienser som saknar livsmedelsmatch eller användbar vikt, utom avsiktligt ignorerade rader med vikt 0 och säkerhet `high`. Befintliga recept får initialt 0 i den nya kolumnen; kör om matchning/omräkning efter granskning för att fylla befintliga värden.

`food-search` bevarar saknade näringsfält som `null`, stoppar nollenergi när protein/fett/kolhydrater är positiva och härleder saknat natrium från salt med 400 mg per gram salt. Klientens typer och visning måste hantera okända värden; befintliga historiska nollor kan inte rekonstrueras. SQL-poängfunktionen returnerar `NULL` vid saknat poängunderlag; ingrediensmatchning mot ofullständig näringsdata ger då fel och importen städas bort, i stället för att spara ett skenbart nollvärde. Detta jobb ändrar inte klientens näringstyper eller gränssnitt.

För driftsättning: kör `supabase/migrations/20261216100000_0009_fas1_recipes_points.sql` efter 0008 och kopiera `supabase/functions/_shared/`, `import-recipe/` och `food-search/` till Edge Functions-katalogen innan tjänsten startas om. `match-recipes` använder den uppdaterade delade matchningskoden. Bygg också om webbappen för poängrättningen. SLV-skriptet ska köras separat först efter datagranskning.

PGlite-testerna kör alla åtta tidigare migrationer i ordning med `pg_trgm`, stubbar bara Supabase-roller och `auth.uid()`, kör 0009 två gånger och kontrollerar RLS, `unmatched_count`, SLV-upsert samt tio TS/SQL-poängfall (även nollkoefficienter, tolerans ±0,05). Installera testberoendet utanför worktree:

```bash
npm install --prefix /tmp/pglite-viktio-k1 --cache /tmp/pglite-viktio-k1/npm-cache @electric-sql/pglite
PGLITE_MODULE=/tmp/pglite-viktio-k1/node_modules/@electric-sql/pglite/dist/index.js npm test
```

Utan `PGLITE_MODULE` hoppas endast databastesterna över. De rena parser-, import-, OFF- och poängtesterna körs alltid. Om Vite inte kan skriva temporär konfiguration/cache i en skrivskyddad `node_modules`-symlänk behöver test- och byggkommandot en tillfällig motsvarande Vite-konfiguration och `cacheDir` i `/tmp`; ändra inte symlänken.

### Admin

Adminsidan (`/admin`) och ändringar av delad data (poängmotor, inställningar, livsmedel och recept som inte är ens egna) kräver att kontot finns i tabellen `app_admins`. Ge ett konto admin:

```bash
ssh vibo-server "docker exec supabase-viktio-db psql -U postgres -d postgres -c \"insert into app_admins (user_id) select id from auth.users where email = 'namn@example.se'\""
```

Kör en ny migrering:

```bash
ssh vibo-server 'docker exec -i supabase-viktio-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction' < supabase/migrations/<fil>.sql
```

## Mobilappar

```bash
npm run ios       # bygger webben, synkar och öppnar Xcode
npm run android   # bygger webben, synkar och öppnar Android Studio
```

Efter ändringar i webbkoden räcker `npm run cap:sync`. App-id: `se.vibogruppen.viktio`.

**Apple Hälsa:** HealthKit-rättigheten finns i `ios/App/App/App.entitlements`. Första gången du bygger till en riktig iPhone behöver du välja ditt team under *Signing & Capabilities* i Xcode, så att HealthKit läggs till i provisioneringsprofilen.

**Health Connect** kräver Android 8 eller senare (minSdk 26). På Android 13 och äldre måste användaren installera appen Health Connect från Play Butik.
