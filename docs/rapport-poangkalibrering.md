# v1-e · Poängkalibrering och aktivering av v2

Arbetet ligger ocommittat på `fas4-k1`. Ingen push, konto­registrering, produk­tionsskrivning eller driftsättning har gjorts. `.env`, `node_modules`, paketfiler och övriga jobbägares filer är orörda. Enda ändrade sidfilen är det uttryckligen tillåtna logikavsnittet i `app-mat-sok.tsx`.

## Klart och lokalt verifierat

- V2 har produktintervall, starkare protein-/fiberavdrag, energigolv för tät mat och noll för produkter under 5 kcal/100 g. V1:s beräkning behålls.
- Budget = avrunda(max(1500, kalorimål) × 0,027). Inget övre v2-tak; v1 behåller 23–60. Veckopool är fortsatt 40 %.
- 73 syntetiska golden-fall med separat Decimal-facit och intervalltest, samt kontroll av alla 105 seedvaror med beslutade intervall. Fullständig vara-för-vara-tabell, 15 seedrecept och mängder för alla exempeldagar finns i [simuleringen](simulering-v2.md).
- `activate_engine_version` byter motor, räknar om alla befintliga användarmål och samtliga recept samt plan-/måltidsmallar i en transaktion. Pauser bevaras, inga mål skapas, dagboksrader ändras aldrig. Även återgång till v1 testas.
- Fel i recept eller gamla mallar rullar tillbaka hela aktiveringen. Återkörning av 0016 och dubbel aktivering ger samma budgetar/receptpoäng. Historisk kopiering behåller originalpoäng och motor-ID.
- Ny loggning och plan-/måltidsskrivningar får aktuell beräkning i databasen. Personliga ingrediensrättningar används för mallens ägare. Explicit synlighetskontroll hindrar läckage av andras privata recept under den privilegierade aktiveringen.
- Klientens näringsmappning bevarar kategori, namn, tillsatt socker och källmetadata; manuella poäng används bara i v1. Direkta näringsläsare får härledd kategorimetadata från SQL. Matsökningen använder kanonisk RPC. Hooken uppdaterar motor och mål vid fokus/motorbyte; motorn läses även var 30:e sekund.

## Varugrupper

Tabellen omfattar relevanta seed- och golden-poster tillsammans. Ranges gäller representativa kategoriserade varor. Okategoriserade/blandade näringsfall har inte fått en påhittad kategori. Värden är poäng/100 g; läsk motsvarar här underlagets 100 ml-konvention.

| Grupp | Beslutat intervall | Uppmätt min–max | Antal fall |
|---|---|---:|---:|
| Grönsaker och svamp | 0 | 0,0–0,0 | 18 |
| Frukt och bär | 0,3–1,5 | 0,9–1,5 | 16 |
| Mager fågel, vit fisk, skaldjur, ägg | 0,5–2,5 | 0,6–2,5 | 13 |
| Kokta baljväxter och magra mejerier | 0,5–2,5 | 0,5–2,5 | 27 |
| Fet fisk | 2,5–4,5 | 3,8–4,5 | 5 |
| Potatis, kokt ris/pasta och gröt | 2–4 | 2,0–3,6 | 9 |
| Rött kött, fläsk och korv | 4–8 | 4,0–8,0 | 11 |
| Bröd, torra havregryn och müsli | 6–10 | 6,3–9,5 | 10 |
| Ost, grädde och feta mejerier | 8–12 | 8,0–12,0 | 10 |
| Godis, choklad, chips, bakverk och proteinbar | 14–20 | 14,0–19,5 | 11 |
| Smör, olja och majonnäs | 22–30 | 22,9–29,9 | 9 |
| Energigivande drycker | 2–3 | 2,0–2,6 | 7 |
| Energifria drycker | 0 | 0,0–0,0 | 4 |
| Nötter och frön | 14–20 (kompletterande regressionsintervall) | 14,9–19,0 | 5 |

Godkänd kategori kommer från `food_categories.slug`, inte från OFF-namn eller fria taggar. OFF utan granskad kategori får ingen kategorinolla. Gamla `zero_point`-markeringar eller manuella poäng ger inga nya v2-undantag. Produkter under 5 kcal är ett separat energiundantag. Avrundning av små portioner kan också ge 0. Fet fisk skiljs vid 8 g fett, fet mejeri vid 8 g och smör/majonnäs vid 60 g. Gruppernas explicita gränser har företräde framför energigolvet.

## Exempeldagar

Varje dag skalas med oavrundade gram till exakt angivet kalorimål, med frukost, lunch, middag och mellanmål. Poängen avrundas per loggrad. Balanserad vid 1500 kcal innehåller gröt/mjölk/bär, kyckling/ris/broccoli/olja, lax/potatis/morot/olja samt bröd/ost/äpple. Mängderna finns i simuleringen. Exempel är syntetiska beräkningar, inte personliga kostråd.

| Dag | kcal | Poäng | Dagsbudget | Andel | Veckopool |
|---|---:|---:|---:|---:|---:|
| Balanserad | 1500 | 36,1 | 41 | 88,0 % | 16 |
| Balanserad | 1800 | 43,3 | 49 | 88,4 % | 20 |
| Balanserad | 2200 | 52,8 | 59 | 89,5 % | 24 |
| Proteinrik | 1500 | 32,3 | 41 | 78,8 % | 16 |
| Proteinrik | 1800 | 38,7 | 49 | 79,0 % | 20 |
| Proteinrik | 2200 | 47,4 | 59 | 80,3 % | 24 |
| Vegetarisk | 1500 | 35,1 | 41 | 85,6 % | 16 |
| Vegetarisk | 1800 | 41,9 | 49 | 85,5 % | 20 |
| Vegetarisk | 2200 | 51,5 | 59 | 87,3 % | 24 |
| Snabbmat | 1500 | 53,6 | 41 | 130,7 % | 16 |
| Snabbmat | 1800 | 64,2 | 49 | 131,0 % | 20 |
| Snabbmat | 2200 | 78,5 | 59 | 133,1 % | 24 |
| Sötsaker | 1500 | 54,8 | 41 | 133,7 % | 16 |
| Sötsaker | 1800 | 65,5 | 49 | 133,7 % | 20 |
| Sötsaker | 2200 | 80,3 | 59 | 136,1 % | 24 |

Alla balanserade dagar ligger inom 85–90 %, snabbmat och sötsaker inom 120–140 %. Proteinrik och vegetarisk är billigare; de behövs inte för att klara budgeten. Golvet 41 följer av 1500 kcal. Det tidigare taket 60 tas bort enbart i v2 så att större kalorimål fortsatt får proportionell budget.

## Verifiering

- `npm run typecheck`: godkänt.
- `PGLITE_MODULE=/tmp/pglite-fas3/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test`: **450/450 tester i 33 filer godkända**.
- `node scripts/verify-data.mjs build`: Vite-produktionsbygge godkänt.
- `PGLITE_MODULE=… node scripts/simulate-engine.mjs`: rapport skapad från lokal seed/golden; tidigare dump-test är också grönt.
- `git diff --check`: godkänt.

Verifieringsskriptet kör `npm test -- --config <temporär konfiguration>` och Vite build med motsvarande React/alias-konfiguration och cache i tempkatalog. Testerna filtreras inte bort. Rena kommandon utan denna konfiguration har inte körts i detta jobb, eftersom tidigare jobb konstaterat att de försöker skriva genom den skyddade `node_modules`-symlänken. Typecheck kördes separat. Inga paket har installerats i worktreen; befintlig PGlite-installation utanför den återanvändes.

PGlite kör **0001–0015 i ordning, därefter 0016 två gånger**. Riktig `pg_trgm` används; Supabase-roller samt `auth.users` och `auth.uid()` stubbas. Nya tester kontrollerar alla golden-intervall, SQL/TS-paritet också vid portionsskalning, varje beslutad seedgrupp, 15 dagars energi/budget, målformel, pausbevarande, adminbehörighet, återställning vid receptfel, upprepning, recept-/plan-/sparad måltidsomräkning, personliga rättningar, RLS, metadata, skydd mot privat receptläckage samt oförändrad dagbok både vid aktivering och vid historisk kopiering. Den gamla v1-referenssviten är fortsatt grön.

## Avgränsningar och komponentändringar för Claude

Backendens v2-aktivering och nya skrivningar är skyddade. Två befintliga komponentvägar behöver följande integration för att även förhandsvisning och extern källregistrering ska vara konsekventa. De har lämnats orörda enligt filägandet:

1. **`src/components/plan/plan-data.ts:82`**, i `preparePlanRows`, receptgrenen: importera `getRecipePointsForUser` från `@/lib/api`. Efter receptläsningen, läs personligt underlag, stoppa om poäng eller något nödvändigt näringsfält är NULL, och ersätt `const recipe = data as Recipe` med `const recipe = { ...data, ...personal } as Recipe`. Nu använder förhandsvisningen globalt cachevärde; databasens plantrigger och nya loggtrigger använder redan rätt personligt värde. Efter personlig rättning kan `refreshPlanItem(item.id)` från `src/lib/meal-plan.ts` användas för att läsa om lagrad planrad.
2. **`src/components/food-add-sheet.tsx:106`**, i `ensureCatalogFood`: för externa OFF-varor, läs käll-ID med slug `open_food_facts`; spara `status: imported`, `source_id`, `source_version`, `source_fetched_at`, `serving_size_g` och `serving_description` i `foods`-upserten. Dessa fält finns nu kvar på `LogFood` men komponenten skriver fortfarande `user_created` och tappar dem. Vid näringsupserten på **rad 115**, bevara även `added_sugar_g` och `salt_g` (NULL när okända). Tilldela ingen automatisk nollkategori. Komponenten behöver också hantera att ofullständigt näringsunderlag nekas i den nya loggtriggern.

Detta är återstående integration utanför tilldelade filer; full visuell klientintegration kan därför inte sägas vara verifierad. SQL-tester visar att gamla klientpoäng inte förs vidare till nya v2-loggrader eller sparade planrader.

Inte verifierat: riktig produktionsmängd, befintliga privata mallars datakvalitet, klinisk lämplighet, verklig OFF-trafik, Deno-/mobilruntime, visuell funktion eller flera samtidiga PostgreSQL-sessioner. Låsen körs i PGlite men fler­sessionsegenskaperna har inte provats. Golden-datan är representativ och syntetisk, inte en källverifierad export. Endast 15 seedrecept finns i checkouten; tre av briefens 18 saknas. Hookens uppdateringar är typkontrollerade men har inte testats i en verklig webbläsare.

## Driftsättning och exakt aktivering

Claude behöver integrera komponentändringarna ovan och granska 0016. Efter redan driftsatt 0015 körs **endast** `supabase/migrations/20261219100000_0016_kalibrering.sql` i en transaktion med `ON_ERROR_STOP=1`, enligt projektets vanliga migreringsrutin. Migrationen aktiverar inget och rör inga dagboksrader. Inga Edge Functions har ändrad produktionskod eller behöver driftsättas för detta jobb. Bygg och driftsätt webbappen efter granskning.

Granska äldre mallar före aktivering. Följande läsfrågor hittar enkla fall utan anknytning; även saknad näring eller numera osynliga recept kan stoppa aktiveringen:

```sql
SELECT id FROM meal_plan_items WHERE diary_rows IS NULL AND food_id IS NULL AND recipe_id IS NULL AND saved_meal_id IS NULL;
SELECT id FROM saved_meal_items WHERE food_id IS NULL AND recipe_id IS NULL;
SELECT i.id FROM meal_plan_items i CROSS JOIN LATERAL jsonb_array_elements(i.diary_rows) e WHERE e->>'food_id' IS NULL AND e->>'recipe_id' IS NULL;
```

Som autentiserad administratör (ett befintligt konto i `app_admins`) är själva aktiveringen **en RPC-åtgärd**:

```ts
await supabase.rpc('activate_engine_version', { p_version: 'v2' });
```

Motsvarande SQL i en session med administratörens användaridentitet:

```sql
SELECT public.activate_engine_version('v2');
```

Den befintliga adminvyn anropar redan denna RPC. Ett rent postgres-anrop utan `auth.uid()` är inte en autentiserad appadministratör och nekas avsiktligt. Ingen separat rebudgetering eller receptkörning ska göras efteråt. Vid fel rullas motor, mål, recept och mallar tillbaka tillsammans; åtgärda den felaktiga mallen/underlaget och gör samma RPC-anrop igen. Skapa inga konton för detta.

Efteråt kan Claude kontrollera aktiv konfiguration och att varje recept har det aktiva motor-ID:t, samt budgetarna för utvalda befintliga kalorimål. Lägg inte om gamla dagboksrader. Öppna klienter uppdateras vid fokus eller nästa motorpoll; en omladdning ger ett omedelbart nytt gränssnitt.

## Ändrade filer

- `README.md`
- `docs/rapport-poangkalibrering.md`
- `docs/simulering-v2.md`
- `scripts/calibrate-golden.py`
- `scripts/calibration-days.d.mts`
- `scripts/calibration-days.mjs`
- `scripts/calibration-ranges.d.mts`
- `scripts/calibration-ranges.mjs`
- `scripts/engine-db.d.mts`
- `scripts/engine-db.mjs`
- `scripts/simulate-engine.d.mts`
- `scripts/simulate-engine.mjs`
- `src/hooks/use-daily-data.ts`
- `src/lib/__fixtures__/golden-foods-v2.json`
- `src/lib/__tests__/api.test.ts`
- `src/lib/__tests__/calibration.test.ts`
- `src/lib/__tests__/meal-plan.test.ts`
- `src/lib/__tests__/points.test.ts`
- `src/lib/api.ts`
- `src/lib/food-log.ts`
- `src/lib/goals.ts`
- `src/lib/health.ts`
- `src/lib/meal-plan.ts`
- `src/lib/points.ts`
- `src/pages/app-mat-sok.tsx`
- `supabase/functions/_shared/__tests__/fas3-data.test.ts`
- `supabase/migrations/20261219100000_0016_kalibrering.sql`

Enda nya migration: `20261219100000_0016_kalibrering.sql`. Inga andra migrationer ändrades.

## Öppna frågor

- Vilka äldre privata mallar saknar användbart underlag i produktion? De har inte lästs här och får inte tyst poängsättas vid aktivering.
- De syntetiska dagarna styr produktkalibreringen. En senare validering mot riktiga, samtyckta menyer och bredare produktdata behövs för att bedöma generalisering.
- Komponentägaren/Claude behöver genomföra de två integrationerna ovan; ingen designändring behövs.
