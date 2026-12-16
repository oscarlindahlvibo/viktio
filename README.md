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

`food-search` bevarar saknade näringsfält som `null` och nekar produkter utan energi. Kontrollerna nekar makron över 100 g/100 g, makrosumma inklusive fiber över 105 g, socker över kolhydrater, mättat fett över fett, salt över 100 g och energiavvikelser större än både 25 % av deklarerad energi och 40 kcal. Energi jämförs med 4 × protein + 4 × kolhydrater + 9 × fett; när makron saknas används deras kända del bara som undre gräns. Verklig nollenergi godtas, men inte tillsammans med positiva energigivande makron. kJ räknas om med 4,184. Portionsvärden räknas om enbart när OFF anger positiv `serving_quantity` i gram (saknad enhet följer OFF:s gramkonvention); explicit ml konverteras inte till gram. Saknat natrium härleds från salt med 400 mg/g. Produkter som nekas skrivs inte till databasen. HTTP-fel, timeout och ogiltig JSON från OFF ger HTTP 502 med svensk `error`, inte en tom lyckad sökning.

SQL och TypeScript ger okända poäng (`NULL`/`null`) vid saknad energi eller ogiltig beräkningsbas. Andra saknade näringsvärden bidrar med 0 endast i poängformeln, inte i API-data. Nollpoängsmarkering och manuella poäng har fortsatt företräde. `formatPoints(null)` ger ”Okänt”. Koefficienter, nollpoängsregler och budgetformel är oförändrade. Historiska nollor kan inte rekonstrueras.

#### Källor, licenser och attribution (0011)

`food_sources` har `license`, `license_url`, `attribution`, `homepage_url`, `version` och `imported_at`. Varje vara har `source_version` och `source_fetched_at`; historiska okända versioner/datum lämnas NULL. `food_source_info(p_food_id uuid)` körs med anroparens RLS och är tillgänglig för anon/authenticated. Den returnerar en rad med `food_id uuid`, `source_name text`, `license text`, `license_url text`, `attribution text`, `homepage_url text`, `source_version text`, `source_fetched_at timestamptz` (ingen rad om varan inte syns). En senare källversion används aldrig som antagen version för en äldre vara.

Appen ska visa följande vid varans källinformation:

- **Livsmedelsverket:** ”Källa: Livsmedelsverket (CC BY 4.0), version …”, med käll- och [licenslänk](https://creativecommons.org/licenses/by/4.0/). Visa ”Version saknas” när versionen är okänd. API:s [licensangivelse](https://dataportal.livsmedelsverket.se/livsmedel/swagger/v1/swagger.json) anger CC BY 4.0. Visa Viktios beräknade poäng separat från källans originaluppgifter.
- **Open Food Facts:** ”Källa: Open Food Facts. Databas: ODbL 1.0. Innehåll: DbCL 1.0.” Länka till [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), [DbCL](https://opendatacommons.org/licenses/dbcl/1-0/) och `https://world.openfoodfacts.org/product/<streckkod>`. Produktbilder omfattas av CC BY-SA och kan ha ytterligare rättigheter: visa även bildens källa och licens när bilder används. Följ OFF:s [licensdokumentation](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/tutorials/license-be-on-the-legal-side.md), inklusive reglerna för bearbetade databaser.
- **Viktio:** ”Källa: Viktio, egna uppgifter”. Källregistret anger egna/seeduppgifter utan att påstå en extern öppen licens. Poster utan registrerad källa ska visas som okänd källa.

SLV-skriptet sparar `version` och hämtningstid i cachefilen och skriver dem till varan vid import; `food_sources.imported_at` är SQL-importens tid. Källans gemensamma version sätts bara när alla importerade poster anger samma version. Hämta därför en ny cache efter uppgraderingen. Gamla cachefiler kan användas, men får okänd hämtningstid/version om uppgifterna saknas.

OFF-svaren innehåller `source='openfoodfacts'`, `status='imported'`, `source_version` (produktens `last_modified_t`, inte OFF:s API-version) och `source_fetched_at` (hämtningstid). **Klienten måste bevara dessa fält vid mappning och sparande**, sätta `foods.source_id` till källan med slug `open_food_facts` och skriva version/tid till `foods`. Edge-funktionen skriver inga sökträffar till databasen. Befintliga klienter som sparar OFF som `user_created` utan källa behöver uppdateras av gränssnittsjobbet; metadata kan inte återställas i efterhand här.

#### Sökning, favoriter och senaste (0011)

Alla RPC:er använder `SECURITY INVOKER`. `src/lib/api.ts` har typade läshjälpare och `copyFoodLog`.

| Kontrakt | Retur och beteende |
| --- | --- |
| `search_foods(p_query text, p_limit int default 30)` | Tabell: `id uuid`, `name text`, `brand text`, `barcode text`, `image_url text`, `package_size text`, `status text`, `zero_point boolean`, `kcal numeric`, `protein_g numeric`, `points_per_100g numeric`, `points_per_serving numeric`, `serving_size_g numeric`, `serving_description text`, `nutrition jsonb`, `source_version text`, `source_fetched_at timestamptz`. Näring/poäng kan vara NULL. |
| `food_favorites` | `user_id uuid NOT NULL default auth.uid()`, `food_id uuid NULL`, `recipe_id uuid NULL`, `saved_meal_id uuid NULL`, `created_at timestamptz NOT NULL default now()`. Exakt ett mål, unikt per användare och mål. Ingen separat `id`. Endast egna SELECT/INSERT/DELETE. Recept måste vara synliga och sparade måltider egna vid INSERT. |
| `recent_foods(p_limit int default 20)` | `SETOF food_log`: hela senaste dagboksraden per unik kombination av `food_id`/`recipe_id`, inklusive senaste `quantity numeric`, `unit text`, `weight_g numeric`, `meal_type text`, `logged_at date` och näringsögonblicksbild. Nyast datum, sedan skapandetid och ID. Endast egna varor/recept; fristående sparade måltider ingår inte. |
| `copy_food_log(p_from date, p_to date, p_meal text default null)` | `integer`: antal kopierade rader. Måltid är `breakfast`, `lunch`, `dinner` eller `snack`; NULL kopierar hela dagen. Samma datum eller ogiltiga parametrar nekas. Historiska poäng och näringsögonblicksbilder bevaras. |

Sökning använder ett GIN/pg_trgm-index på `foods.name` och rankar exakt namn, ordbörjan, trigramlikhet, därefter verifierad status och annan källa före OFF. Kolumner för `name_sv` eller synonymer finns inte i nuvarande schema. Resultatet innehåller standardportion och vald näringsrad i samma svar. Limit begränsas till 0–100; kortare än två tecken ger inga träffar. `food-search` använder RPC:n för lokala namnsökningar och fyller på med OFF; lokala UUID:n och `nutrition` behålls, medan externa träffar fortfarande har näringsvärden på toppnivån och `source='openfoodfacts'`. **Klienten får inte mappa lokala svar som externa OFF-produkter.** Använd typerna `LocalFoodSearchResult` respektive `ExternalFoodSearchResult` från `src/lib/types.ts` och skilj grenarna på lokalt `id` respektive `source='openfoodfacts'`. När 30 lokala träffar finns görs inget OFF-anrop. Annars ger ett OFF-fel 502 för hela Edge-anropet även om lokala träffar finns.

Kopiering tar ett transaktionsbundet advisory lock per användare. En RLS-skyddad tabell, `food_log_copy_requests(user_id uuid, source_log_id uuid, target_date date, copied_at timestamptz)`, registrerar varje källrad/måldatum. Förnyad kopiering inom 10 sekunder returnerar 0 för redan kopierade rader, även när heldag och enskild måltid överlappar. Efter 10 sekunder är en medveten ny kopiering tillåten. Loggrader och kvitton skrivs i samma transaktion och rullas tillbaka tillsammans vid fel. `clock_timestamp()` används så att väntan på låset inte förlänger skyddet felaktigt.

#### Referensdata, verifiering och integration

`src/lib/__fixtures__/golden-foods.json` innehåller 43 livsmedelsfall och 10 viktade receptfall. Näringsvärdena är representativa, syntetiska regressionsunderlag och **inte en källverifierad SLV-export**. Poängfacit har räknats separat med v1-formeln, inte lästs från appens beräkning. Samma lista testas mot TypeScript och `food_points_100g` med tolerans ±0,05, inklusive nollkoefficient, saknad fiber, annan `per_amount`, olja, vatten, lightläsk och hög salthalt. Tio ingredienslistor testas radvis med ±10 % vikt. Seedögonblicksbilden omfattar samtliga **15** seedrecept i denna checkout; briefens ytterligare tre saknas. Testet jämför både lagrade totaler och ny SQL-beräkning från ingredienser och larmar över 10 % avvikelse eller ändrad receptuppsättning. Uppdatera bilden endast efter medveten granskning.

Installera PGlite utanför worktree, och använd miljövariabeln för databastesterna:

```bash
npm install --prefix /tmp/pglite-viktio-k1 --cache /tmp/pglite-viktio-k1/npm-cache @electric-sql/pglite
PGLITE_MODULE=/tmp/pglite-viktio-k1/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test
npm run typecheck
node scripts/check-golden-foods.mjs
node scripts/verify-data.mjs build
```

Skriptet kör `npm test` respektive Vite med motsvarande React/alias-konfiguration och cache i en tempkatalog. Inga paket installeras i worktree och inga tester filtreras bort. Byggsteget kör enbart Vite; typecheck är ett separat krav. Utan `PGLITE_MODULE` hoppas databastesterna över.

PGlite kör 0001–0010 i ordning och 0011 två gånger, med riktig pg_trgm och endast stubbar för Supabase-roller, `auth.users` och `auth.uid()`. Testerna kontrollerar poängparitet, källmetadata, återkörbar SLV-upsert, favoriter/RLS, privata recept, senaste-rader och kopiering med/utan måltid samt tiosekundersgränsen. Sökningen tog cirka 2–3 ms på den lilla seedmängden, inte på en full SLV-import. Flera samtidiga PostgreSQL-sessioner, Deno-runtime och verkliga OFF-anrop är inte verifierade av dessa tester.

Vid integration behöver Codex 2/Claude anpassa följande, utanför datajobbets filägande:

- `src/components/food-add-sheet.tsx`: nullable näringsstate; visa okänt och stoppa poängloggning utan energiunderlag; bevara OFF:s käll-ID/version/tid och salt; använd explicit `serving_size_g`. Historiska dagboksfält är fortfarande NOT NULL och får inte tyst fyllas med påhittad näring.
- `src/pages/app-mat-sok.tsx`: nullsäker portionsskalning och näringsvisning, behåll lokala UUID:n/näringsrad, bevara externa källfält och använd RPC i stället för den gamla lokala extra-hämtningen.
- `src/pages/app-mat-skanna.tsx`: nullsäker portionsskalning, bevara okända näringsvärden och OFF-metadata.
- `src/components/safety/paused-food-log.ts`: hantera nullable näring utan att förvandla okänt till känt nollvärde (samordnas med Codex 3).
- `src/lib/privacy.ts`: lägg till `food_favorites` och `food_log_copy_requests` i `PERSONAL_TABLES`, med stabil sortering som inte antar en `id`-kolumn (exempelvis `user_id` och därefter målkolumnerna). Befintligt integritetstest larmar tills detta är gjort.

**Driftsättning efter integration/granskning:** kör `20261217100000_0011_fas2_data.sql` efter fas 1-migrationerna, kopiera `_shared/` och `food-search/` och starta om Edge Functions. `import-recipe` och `match-recipes` har inga egna nya ändringar i fas 2. Bygg webbappen efter att gränssnittets null-anpassningar och dataexport är klara. Kör därefter vid behov SLV `fetch` till en ny cache, granska SQL och importera i en transaktion. Inget skript behöver köras för att aktivera favoriter/senaste/kopiering och ingen omräkning/formeländring ingår i 0011.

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
