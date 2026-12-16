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

V1:s nollpoängsvaror sätts konservativt i skriptet (`categorize`): ren frukt, grönsaker, baljväxter, fisk, ägg, mager fågel och mager naturell yoghurt.

Importerade recept får sina ingredienser tolkade ("2 dl havregryn" → 70 g) och matchade mot livsmedel i `supabase/functions/_shared/ingredients.ts`, med fuzzy-sökning i databasfunktionen `match_food`. Poängen räknas av `food_points_100g`, som följer samma formel som `src/lib/points.ts`. Nollställda koefficienter respekteras och näringsvärden normaliseras med `per_amount`; 100 kcal per 50 g ger 6 poäng per 100 g med v1:s kalorivikt. Koefficienterna och nollpoängsreglerna är oförändrade.

Ingrediensvikterna är uppskattningar: vätskor cirka 100 g/dl, mjöl 60 g/dl, socker och okokt ris 85 g/dl, havregryn 35 g/dl. Okända volymmått använder vattendensitet (1 g/ml); okända styckmått använder 100 g och flaggas som uppskattade. Burk tonfisk uppskattas till 120 g avrunnen vikt, tomater/kokosmjölk till 400 g och bönor/kikärtor/majs till 230 g avrunnet. Angiven vikt och `à`-mängder går före dessa schabloner. Tillstånd som kokt, okokt och torr bevaras i sökningen.

Import via `import-recipe` kräver inloggning och sparar `created_by` samt `visibility = 'private'`. Köket.se (inklusive underdomäner) och den tidigare Köket-namnsökningen svarar 403 med `Import från Köket är pausad.`. Andra källor kan importeras om sidan innehåller ett Schema.org-recept i JSON-LD. Hämtningen tillåter enbart HTTPS/443, kontrollerar alla DNS-adresser och varje omdirigering (högst tre), låser anslutningen till en kontrollerad IP-adress med vanlig TLS-certifikatkontroll och begränsar tiden till 10 sekunder och kroppen till 2 MiB. Komprimerade svar nekas om servern inte respekterar `Accept-Encoding: identity`. Vid ingrediens- eller RPC-fel tas det nyskapade receptet bort; även fel vid borttagningen rapporteras.

Migration 0009 döljer befintliga Köket-recept och gör ägda importer privata. Anonyma ser offentliga recept, inloggade även sina egna och administratörer alla. Ingredienser och sparade receptlänkar följer synligheten; andra användares privata dagboks-/planrader förblir skyddade av sina ägarpolicyer. `unmatched_count` räknar ingredienser som saknar livsmedelsmatch eller användbar vikt, utom avsiktligt ignorerade rader med vikt 0 och säkerhet `high`. Befintliga recept får initialt 0 i den nya kolumnen; kör om matchning/omräkning efter granskning för att fylla befintliga värden.

`food-search` bevarar saknade näringsfält som `null` och nekar produkter utan energi. Kontrollerna nekar makron över 100 g/100 g, makrosumma inklusive fiber över 105 g, socker över kolhydrater, mättat fett över fett, salt över 100 g och energiavvikelser större än både 25 % av deklarerad energi och 40 kcal. Energi jämförs med 4 × protein + 4 × kolhydrater + 9 × fett; när makron saknas används deras kända del bara som undre gräns. Verklig nollenergi godtas, men inte tillsammans med positiva energigivande makron. kJ räknas om med 4,184. Portionsvärden räknas om enbart när OFF anger positiv `serving_quantity` i gram (saknad enhet följer OFF:s gramkonvention); explicit ml konverteras inte till gram. Saknat natrium härleds från salt med 400 mg/g. Produkter som nekas skrivs inte till databasen. HTTP-fel, timeout och ogiltig JSON från OFF ger HTTP 502 med svensk `error`, inte en tom lyckad sökning.

SQL och TypeScript ger okända poäng (`NULL`/`null`) vid saknad energi eller ogiltig beräkningsbas. Andra saknade näringsvärden bidrar med 0 endast i poängformeln, inte i API-data. I v1 har nollpoängsmarkering och manuella poäng fortsatt företräde. `formatPoints(null)` ger ”Okänt”. V1:s koefficienter, nollpoängsregler och budgetformel är oförändrade. Historiska nollor kan inte rekonstrueras.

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

#### Fas 3 och 4: versionsstyrda poäng och kalibrerad v2 (0013, 0016)

0013 skapade en inaktiv v2 och personliga ingrediensrättningar. 0016 kalibrerar endast v2 och aktiverar den inte. V1:s koefficienter, nollundantag, manuella poäng och budgetformel behålls. Migrationerna körs i ordning; efter redan driftsatt 0015 behövs endast `20261219100000_0016_kalibrering.sql`.

V2 använder grundformeln `0,03 × kcal − 0,10 × protein − 0,12 × fiber + 0,04 × socker + 0,08 × tillsatt socker + 0,07 × mättat fett + 0,018 × fett + 0,0008 × natrium (mg)`. Saknade andra näringsfält bidrar med 0 endast i poängformeln; saknad energi/bas ger okända poäng. Godkända kategorier begränsar sedan poängen till produktintervallen i [simuleringen](docs/simulering-v2.md). Gränserna är produktbeslut, inte näringsfakta eller klinisk validering. Fet fisk skiljs från mager vid 8 g fett/100 g, feta mejerier vid 8 g och smör/majonnäs vid 60 g. Smör i seedens mejerikategori följer därmed fettgruppen.

Vid minst 350 kcal/100 g finns ett energigolv på `kcal × 0,025`; vid dessutom minst 20 g protein är golvet minst 14 poäng före gruppens intervall. Detta hindrar stora protein-/fiberavdrag för proteinbars och nötter. Snabbmat har ett eget golv på `kcal × 0,036`. Gruppernas explicita gränser går före golvet (exempelvis bröd 6–10 och rött kött 4–8). Vanligt formelgolv är 0,1. Under 5 kcal/100 g blir resultatet alltid 0, inklusive vatten, svart kaffe och lightläsk. Portionsavrundning sker till en decimal efter viktsskalning, inte före. Även små portioner kan därför avrundas till 0.

Nollkategori i v2 är `gronsaker` eller `svamp`, med namnundantag för potatis, avokado/avocado och oliver. Den gamla `zero_point`-flaggan behövs inte för en godkänd kategori och ger inte undantag i andra kategorier. **OFF-varor utan granskad kategori får ingen kategorinolla**; kategorin härleds inte från produktnamnet eller OFF:s fria taggar. Undantaget under 5 kcal gäller även utan kategori. Nya nordiska poster behöver kategorigranskas. `food_nutrition.food_category`/`food_name` är härledda metadata som underhålls av triggers för direkta näringsläsare. Ursprunglig näringsdata skrivs inte om av beräkningen.

Budget för v2 är `avrunda(max(1500, kalorimål) × 0,027)`, utan övre poängtak som bryter sambandet med kalorimålet. Det ger **41 / 49 / 59** poäng vid **1500 / 1800 / 2200 kcal** och veckopool **16 / 20 / 24** (40 %). V1 behåller sin tidigare formel och 23–60. De tre balanserade exempeldagarna kostar 88–89,5 % och snabbmat/sötsaker 131–136 %. Alla 15 dagar och deras mängder finns i simuleringen. Underlaget är syntetiskt, inte en verklig användarstudie.

`food_score_v(food_id, version)` är varuberäkningen inklusive kategori. `food_points_100g_v(n, version)` använder näringsradens härledda kategorimetadata om de finns; `food_v2_points(n, category, name)` tar kategori explicit. SQL och TypeScript använder samma regler och normalisering. SQL returnerar oavrundat underlag, klienten avrundar vald vikt. Recept avrundar per ingrediensrad. `recalculate_recipe` beräknar från aktuell näring och enbart globala mappningar; personliga recept läses genom `recipe_points_for_user`.

**Aktivering:** som inloggad administratör, kör en gång `activate_engine_version('v2')` (adminvyn använder samma RPC). I samma transaktion byts motor, alla befintliga mål får budget/pool med 1500-kcal-golv, samtliga recept räknas om och redigerbara plan-/måltidsmallar uppdateras för respektive ägare. Pauser och pausorsaker ändras inte; inga nya mål skapas. Historiska dagboksrader ändras aldrig. Lås samordnar aktivering och nya skrivningar. Fel rullar tillbaka allt. Återaktivering av samma version går att upprepa. Även återgång till v1 räknar om mallar/mål/recept, medan dagboken bevaras.

Mallrader utan vara/recept eller användbart näringsunderlag stoppar aktiveringen med ett fel; det sker ingen tyst nollning eller partiell aktivering. Granska sådana äldre mallar före driftsättning. Nya v2-loggrader beräknas vid INSERT med aktuell motor/personliga recept, även om en öppen klient har gammalt motor-ID eller gamla poäng. Kopiering genom `copy_food_log` är uttryckligen historisk och bevarar originalvärdena. Vanlig snabbregistrering skapar däremot nya värden. Pausad loggning undantas från poängomräkningen. Målskrivningar skyddas på motsvarande sätt i databasen. Klienthooken laddar aktiv konfiguration atomiskt, uppdaterar vid fokus/var 30:e sekund och läser om mål efter motorbyte. `refreshPlanItem` finns för omläsning efter personliga ändringar.

Matsökningen använder `search_foods`, vilket också respekterar kanoniska dubbletter. `food-log.ts` behåller kategori, namn, tillsatt socker och externa källfält och använder manuella poäng enbart i v1. Befintliga komponenter som sparar externa varor behöver fortfarande föra vidare källfälten till katalogskrivningen; exakt anvisning och övriga avgränsningar finns i [slutrapporten](docs/rapport-poangkalibrering.md). Dessa komponentfiler ingår inte i detta jobb.

##### Policygranskning

0006 hade redan stängt motor- och de flesta referenspolicyerna. 0013 ersätter samtliga skrivpolicyer på nedanstående 14 tabeller och lämnar deras SELECT-policyer oförändrade. Service role använder sin vanliga BYPASSRLS. Följande äldre policyer tas bort på en databas med 0001–0012:

| Tabell | Borttagna policyer |
| --- | --- |
| `point_engine_versions` | `insert_point_engine_versions`, `update_point_engine_versions` |
| `point_engine_rules` | `insert_point_engine_rules`, `update_point_engine_rules` |
| `zero_point_rules` | `insert_zero_point_rules`, `delete_zero_point_rules` |
| `foods` | `insert_foods_user`, `update_foods_owner` |
| `food_nutrition` | `insert_food_nutrition`, `update_food_nutrition` |
| `food_servings` | `insert_food_servings` |
| `external_products` | `insert_external_products`, `update_external_products` |
| `exercises` | `insert_exercises` |
| `app_settings` | `insert_app_settings`, `update_app_settings` |
| `provider_cache` | `insert_provider_cache`, `update_provider_cache`, `delete_provider_cache` |
| `ingredient_mappings` | `insert_ingredient_mappings`, `update_ingredient_mappings` |
| `food_categories`, `food_sources`, `recipe_sources` | Inga tidigare skrivpolicyer. |

För **varje** tabell ovan skapas de tre policyerna `fas3_<tabell>_insert`, `fas3_<tabell>_update`, `fas3_<tabell>_delete` (42 namngivna policyer totalt). Delade referenser kräver `is_admin()`. `foods` tillåter även `created_by=auth.uid()`; näring och portioner tillåter även livsmedlets ägare. Mappningar tillåter bara egna rader, eller global rad med `user_id IS NULL` för admin. Även DELETE och tidigare saknad adminhantering täcks uttryckligen. 0009:s ägarskydd för recept/ingredienser och 0010–0012:s ägarskydd för träning/persondata kvarstår.

Granskningen av `.insert(`/`.update(`/`.upsert(` i `src` och Edge Functions visar att manuell vara och klientens sparade OFF-vara anger ägare, och att receptimport skriver via ägda recept/service-klient. Sökfunktionen gör inga katalogskrivningar. Befintlig klient tappar fortfarande OFF:s källmetadata vid sparande (`food-add-sheet.tsx`, utanför tilldelningen); det är ett separat integrationsbehov. Ingen funktionstestning mot riktiga servrar har gjorts.

##### Nordiska källor och offlineimport

Båda källorna har CC BY 4.0 enligt primärkällor kontrollerade 2026-12-16. Migrationen registrerar källor och attribution, **inga nordiska varor** och inga påhittade importdatum/versioner.

- **Fineli, THL:** [öppna data och CSV-paket](https://fineli.fi/fineli/en/avoin-data), [filinstruktion](https://fineli.fi/fineli/content/file/8/Fineli_data_file_instructions), [näringskoder/enheter](https://fineli.fi/fineli/content/file/11/Fineli_nutrient_factors). CC BY 4.0, attribution: ”Finnish Institute for Health and Welfare. (2019). Finnish food composition database Fineli. Release 20. [Dataset]. https://fineli.fi”. Paket innehåller finska, svenska och engelska namn. Hemsidan erbjuder release 20 från 2019; paketets ålder ska inte döljas. Det finns även JSON-API. CSV-paketets hämtning gav HTTP 403 här; full verklig Fineli-export är **inte verifierad**.
- **Matvaretabellen, Mattilsynet:** [aktuella användningsvillkor](https://mattilsynet.no/mat-og-drikke/matvaretabellen/opphavsrett), [API och JSON/EDN](https://matvaretabellen.mattilsynet.io/en/api/), [Excel/ODS](https://www.mattilsynet.no/mat-og-drikke/matvaretabellen/last-ned). CC BY 4.0, obligatorisk attribution: ”Matvaretabellen 2026. Mattilsynet. www.matvaretabellen.no”. Skriptet använder `/api/nb/foods.json` och `/api/en/foods.json`. Tio verkliga poster från vardera språkexporten finns i testfixturen med licens/källa/hämtningstid. API är inte versionsbundet; spara releaseår, hämtningstid och gärna egen filkontrollsumma i cachen.

Båda skripten är offlineverktyg som **enbart skriver SQL till stdout**. De innehåller ingen databasanslutning och läser inga miljöhemligheter. Granska SQL och tillämpa senare i separat driftsättning. Ingen import har körts mot riktig databas.

```bash
# metadata.json i cachekatalogen: {"version":"2026","fetched_at":"2026-12-16T12:00:00Z"}
node scripts/matvaretabellen.mjs /private/tmp/matvaretabellen-cache > /private/tmp/matvaretabellen-review.sql
# Där finns foods-nb.json och foods-en.json som oförändrade API-filer.

# Uppackad Fineli-cache: food.csv och component_value.csv (Windows-1252, semikolon).
# Namnfiler: foodname.csv (FOODID, LANG/ LANGUAGE/ LANGCODE = EN/SV, FOODNAME),
# eller separat exporterade food_en.csv och food_sv.csv (FOODID, FOODNAME).
node scripts/fineli.mjs /private/tmp/fineli-cache > /private/tmp/fineli-review.sql
```

Fineli-mapparen använder ENERC kJ/4,184 → kcal, PROT → protein (även alias PROCNT), CHOAVL → kolhydrat, SUGAR → totalsocker, FAT → fett, FASAT → mättat fett, FIBC → fiber (FIBT som reserv) och NA → natrium i mg. SUGADD stöds om det finns, annars NULL. Namnfilernas exakta layout behöver kontrolleras mot det nedladdade paketet; dokumenterat cachekontrakt ovan testas med tio **syntetiska**, tydligt märkta poster. Matvaretabellen använder `calories` kcal eller `energy` kJ, samt Protein, Karbo, Mono+Di, Fett, Mettet, Fiber och Na; Sukker är tillsatt socker. Endast rätt enhet godtas. Tomma, negativa och ogiltiga värden blir NULL, verkliga nollor bevaras. Importen gör upsert per källa/externt ID, behåller originalnamn i `original_name`, engelska i `name_en`, svensk källtext om tillgänglig i `name`, och källversion/hämtningstid. Ingen automatisk översättning.

`canonical_food_id` pekar på en befintlig SLV-vara vid exakt matchning av ett svenskt källnamn. `search_foods` döljer då sekundärposten, men behåller dess näring och proveniens. Ingen fuzzy- eller norsk/engelsk namnlikhet antas betyda samma livsmedel; rå/kokt och olika produkter får inte slås ihop av misstag. Matvaretabellen saknar svensk namnexport, så motsvarigheter behöver en granskad mappning före bred import. Omatchade originalposter finns kvar som egna poster tills detta har gjorts.

##### Personlig ingrediensrättning

Receptvyn visar vald vara och gram. Inloggade kan rätta publika recept, och ägaren kan rätta sitt privata recept. `save_ingredient_correction(p_ingredient_id uuid,p_food_id uuid,p_weight_g numeric)` sätter alltid anroparens användar-ID och kräver läsbart publikt/eget recept samt vikt större än 0 och högst 100 000 g. UI anger att vikten avser hela originalreceptet. Ändringar av vald vara och/eller vikt påverkar bara användaren.

`recipe_points_for_user(p_recipe_id uuid)` kör SECURITY INVOKER och returnerar ett JSON-objekt med `engine_version_id`, `version`, `total_points`, näringsvärden per portion och `ingredients` med `id`, `food_id`, `food_name`, `weight_g`, `points`, `corrected`. Prioritet: egen radbunden rättning, egen textmappning, global mappning, receptets matchning. Unika partiella index separerar användare, globala texter och individuella ingrediensrader. A:s rättning ändrar inte recepttabellen eller B:s beräkning. Vid okänd viktig ingrediens/energi blir totalpoängen NULL. Saknade näringsvärden ger NULL per näringsfält, och loggningen stoppas om underlaget är ofullständigt. Vid loggning läses personligt underlag igen och dess motor-ID sparas tillsammans med poäng och näringsögonblicksbild.

##### Lokal validering och driftsättning

```bash
npm i --prefix /tmp/pglite-fas3 --cache /tmp/pglite-fas3/cache @electric-sql/pglite
PGLITE_MODULE=/tmp/pglite-fas3/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test
PGLITE_MODULE=/tmp/pglite-fas3/node_modules/@electric-sql/pglite/dist/index.js node scripts/simulate-engine.mjs
npm run typecheck
node scripts/verify-data.mjs build
```

Simuleringen kan också läsa en lokal JSON-dump: `{foods:[{name,category,zero_point,manual_points,nutrition}],recipes:[{name,servings,ingredients:[{food_index,weight_g}]}]}`. Kör `node scripts/simulate-engine.mjs dump.json`. Utan dump används 105 seedvaror, 73 syntetiska golden-fall, 15 seedrecept och 15 exempeldagar. Varje vara med ett beslutat intervall redovisas mot det. `python3 scripts/calibrate-golden.py` återskapar separat Decimal-facit. Bygg webbappen efter uppdaterad rapport, eftersom admin visar rapporten från bygget.

PGlite kör 0001–0016 i ordning och därefter 0016 igen, med riktig `pg_trgm`, Supabase-roller och stubbar för `auth.users`/`auth.uid()`. Se [slutrapporten](docs/rapport-poangkalibrering.md) för aktuella kommandon, testresultat, exakt driftsättning och begränsningar. Test/bygge använder temporär konfiguration/cache via `verify-data.mjs` för att inte skriva genom `node_modules`-symlänken. Ingen databas eller server har uppdaterats av detta jobb.
