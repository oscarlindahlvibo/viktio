# v1-f · Receptdata och migration 0017

## Levererat

- 200 JSON-filer för den fasta listans 200 rätter: 200 klassiska recept och 182 lättare varianter. De 18 utan separat lättare variant har `lighter: null`. Namn och slugs i `dishes.json` är oförändrade.
- Gramvikter för hela satsen, mängd/enhet, 4–8 steg, uppskattad förberedelse-/tillagningstid och samma portionsantal i båda varianterna. Mat ger fyra portioner; bakverk har angivet antal bitar. Alla lättare varianter har en kort sammanfattning.
- `compute.mjs --live` har körts mot den verkliga publika katalogen och den läsande `match_food`-RPC:n. Produktionskod för matchning och v2 återanvänds. **200/200 rätter har 0 omatchade ingredienser i båda varianterna**, enligt befintlig matchares regler. De 182 lättare varianterna ger minst 20 % lägre poäng med samma antal portioner/bitar. Ingen lunch-/middagshuvudrätt ligger utanför 150–1 100 kcal per portion. Exakta belopp finns i [översikten](oversikt.md).
- 0017 skapar de sex begärda receptkolumnerna, unik slug, variantkopplingar, publik media-bucket med skyddade skrivpolicyer samt 382 nya recept med ingredienser. Gamla recept utan dessa slugs ändras inte. Stabilt genererade ingrediens-ID:n bevarar personliga rättningar vid återkörning.
- [Schema och beräkningsmetod](schema.md), revisionsögonblicksbilder, Vitest-korpustester och fristående SQL-validerare.

Ingen produktionsdatabas eller server har uppdaterats. Inga konton, commits, pushes eller paketinstallationer i worktreen. `.env`, `node_modules`, paketfiler, `dishes.json`, sidor, komponenter, bilder och träningsfiler har inte ändrats.

## Verifiering och ett kvarstående integrationsfel

Följande är verifierat lokalt:

```sh
npm run typecheck
node scripts/verify-data.mjs test
node scripts/verify-data.mjs build
PGLITE_MODULE=/tmp/pglite-fas3/node_modules/@electric-sql/pglite/dist/index.js node scripts/recipes/verify-sql.mjs
```

`verify-data.mjs test` kör hela `npm test` med projektets React/alias-konfiguration och cache i tempkatalog. Utan `PGLITE_MODULE` är **826 tester godkända och 37 befintliga databastester överhoppade**, inklusive **407 nya recepttester**. Byggkommandot kör `npx vite build` via `npm exec` med motsvarande temporära konfiguration. Detta undviker skrivning genom den delade `node_modules`-symlänken. Typecheck körs separat. Ingen Vitest-testfil filtreras bort.

Receptjobbets SQL-validering kör **0001–0016 i ordning och 0017 två gånger i separata transaktioner**, med riktig pg_trgm och endast Supabase-/Storage-stubbar. Den jämför 15 äldre receptrader och deras ingredienser före/efter, kontrollerar alla 382 nya rader, 182 variantkopplingar, unika slugs, steg, bildadresser, källa och publik synlighet. RLS nekas för INSERT/UPDATE/DELETE samt flytt in i media för anon/authenticated även med en bred äldre tillåtande policy; service_role kan skriva. Därefter körs `apply_ingredient_match` och `recalculate_recipe` lokalt för **3 879 ingrediensrader** med verklig sparad katalognäring. Samtliga 382 recept jämförs mot TypeScript-beräkningen för poäng och fem näringsfält. En ytterligare återkörning efter matchning bevarar resultat, vikter och en personlig rättning. Se [exakt SQL-protokoll](sql-validering.md).

**Den breda befintliga testsuiten är däremot inte helt grön när `PGLITE_MODULE` aktiverar alla äldre databastester: 860 godkända, 3 fel.** Dessa filer ligger utanför jobbets filägande och har lämnats orörda:

1. `supabase/functions/_shared/__tests__/fas2-data.test.ts:60`: fryst seedbild jämför samtliga ägarlösa recept med exakt 15 namn. Efter 0017 finns 397 rader. Avgränsa regressionsbilden till de ursprungliga seedrecepten eller låt fas 2-fixturen uttryckligen stanna före 0017.
2. `supabase/functions/_shared/__tests__/fas3-data.test.ts:221`: simuleringen förväntar exakt 15 recept men läser nu 397. Frys migrationsgränsen för den äldre fixturen eller uppdatera testets uttryckliga dataset.
3. `src/lib/__tests__/calibration.test.ts:140` (även namnsökning vid rad 100): väljer `Havregrynsgröt med bär` enbart på namn. Den nya namndubblettens stora vattenrad är ännu omatchad och ger NULL food_id vid försöket att spara en personlig rättning. Välj det avsedda äldre receptet uttryckligen, till exempel med dess seed-ID eller `slug IS NULL`, på båda ställena.

Claude behöver göra dessa testfixturändringar och köra den breda PGlite-sviten igen. Att uppdatera testernas avgränsning är inte samma sak som att ändra äldre produktionsrecept. Ingen fullständig grön databasaktiverad testsuite påstås i denna rapport.

## Vad som inte verifierats

Recepten är skrivna och beräkningskontrollerade men inte provlagade. Mängder, tider, fettupptag, portionsupplevelse och hur väl de lättare bakverken jäser/sätter sig behöver redaktionell provlagning. Ingen visuell klient-, mobil-, bild-, Storage-HTTP- eller Deno-testning har gjorts. RLS-test använder riktiga PostgreSQL-policyer på stubbade Storage-tabeller, inte den självhostade Storage-tjänsten. Flera samtidiga PostgreSQL-sessioner ingår inte.

Den använda katalogbilden består av 191 valda livsmedel: 178 från Livsmedelsverket och 13 befintliga Viktio-varor. Matcharen kan välja Viktio-raden vid lika namn; det redovisas per ingrediens. Ingrediensnamnen kan matchas mot katalogens SLV-namn, men näringskällan för en faktisk seedträff är fortfarande Viktio. Vatten, kryddor, jäst, buljong m.m. ignoreras enligt produktionskodens regler. Därmed underskattas bland annat buljongens natrium. Ingen ytterligare källa eller saknad databasversion har hittats på. En ny ommatchning kan välja en annan lika rankad katalograd eller få ändrade näringsvärden; jämför då den nya rapporten före publicering.

## Befintliga recept och öppna frågor

Publik läsning returnerade **15 befintliga recept**, inte 18. Fyra exakta namnöverlapp: **Havregrynsgröt med bär, Räksmörgås, Röd linssoppa och Tonfisksallad**. Även bolognese, yoghurt/bär/nötter, ägg/keso, kycklingrätter, lax med gryn, torsk med potatis och bönrätter har tematiska överlapp. Full lista med lästa namn/ID:n finns i `_reference/foods.json`. Opublicerade/privata recept kan inte räknas via den publika läsningen.

Claude/Oscar behöver avgöra om de fyra namndubbletterna ska visas samtidigt. Inga gamla rader har dolts eller skrivits över. Listans två snarlika rätter `ugnspannkaka-flask` och `flaskpannkaka` samt bolognese/köttfärssås behåller avsiktligt egna slugs och närliggande grundrecept. `sushi-bowl` har det beslutade namnet Pokébowl med lax; grundslugen används även för bilden.

Matchnings-RPC:ns tie-break vid lika namn saknar stabil källprioritering. Det är ett möjligt separat datajobb; receptjobbet ändrar inte `_shared` eller andra migrationer. Klassiska fetaost-/gorgonzolarätter använder katalogens närmaste salladsost-/ädelostpost, vilket förklaras i schemat.

## Driftsättning för Claude

1. Integrera Codex 2:s receptvy/bilder, gör testfixturändringarna ovan och granska 0017 samt receptdata. Bevara visning av samma exakta namn för båda varianterna och använd `variant_kind` för valet. Bakverksantal och serveringsroll finns i `servings` och `tags`. Kontrollera att bilderna använder de fasta slugarna.
2. Kontrollera att 0001–0016 redan är körda och att v2 är aktiv. Kör **endast den nya migrationen** i en transaktion med `ON_ERROR_STOP=1`:

   ```sh
   ssh vibo-server 'docker exec -i supabase-viktio-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction' < supabase/migrations/20261220100000_0017_recept.sql
   ```

   Bucket skapas med `ON CONFLICT DO NOTHING`. Om en befintlig media-bucket är privat avbryter migrationen i stället för att exponera dess eventuella innehåll; granska detta separat. Saknas Storage-schemat helt skriver migrationen en NOTICE och hoppar över bucketdelen; på produktions-Supabase ska schemat finnas och bucket/policyer ska kontrolleras. Äldre rader utan de nya slugarna lämnas orörda.
3. Lägg Codex 2:s WebP-bilder i `media/recipes/<grundslug>.webp` med service_role. Kontrollera HTTP-läsning av alla 200 bildadresser separat; receptjobbet har inga bildfiler och har inte laddat upp något.
4. Skapa en **läsande** plan för exakt de nya receptens ID:n efter migrationen:

   ```sh
   node scripts/recipes/deployment-plan.mjs > /tmp/viktio-recept-rematch.json
   ```

   Skriptet använder anon, läser paginerat, kräver exakt 382 av korpusens slugs och kontrollerar namn, portioner, variantkopplingar och bildadresser. Det skickar inga skrivningar.
5. Anropa därefter befintlig `match-recipes` med **service role**, en begäran per ID i den genererade planen. Följande kod är en driftsättningsanvisning för Claude och **har inte körts här**. Tillför service-nyckeln via den godkända servermiljön, skriv den inte i fil eller logg:

   ```js
   import { readFile } from 'node:fs/promises';
   const plan = JSON.parse(await readFile('/tmp/viktio-recept-rematch.json', 'utf8'));
   const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
   if (!key) throw new Error('Service-nyckel saknas');
   for (const { recipe_id } of plan) {
     const response = await fetch('https://supabase.viktio.vibogruppen.se/functions/v1/match-recipes', {
       method: 'POST',
       headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' },
       body: JSON.stringify({ recipe_id, rematch: true }),
     });
     if (!response.ok) throw new Error(`Ommatchning misslyckades: ${recipe_id}, HTTP ${response.status}`);
     const result = await response.json();
     if (result.recipes !== 1) throw new Error(`Oväntat svar för ${recipe_id}`);
   }
   ```

   Använd ingen `all: true`-körning: den skulle också räkna om äldre recept. Migrationens närings- och poängvärden är startvärden från rapporten; ingredienserna är markerade omatchade fram till den här körningen. Publicera receptvyn först efter att ommatchningen och kontrollen är klara.
6. Kör `node scripts/recipes/deployment-plan.mjs --verify`. Detta kontrollerar läsande att alla 382 rader har 0 omatchade ingredienser och aktuellt v2-motor-ID. Jämför dessutom portionsnäring och poäng mot `_reference/computed.json` och utred eventuell katalog-/matchningsdrift. Läsprovet är ännu inte utfört eftersom 0017 inte är driftsatt.
7. Bygg och driftsätt integrerad webb-/mobilversion enligt projektets rutin. Inga Edge Functions har ändrats av detta jobb och behöver driftsättas för just recepten. Kör inte v2-aktivering igen och ändra inga historiska dagboksrader.

## Ändrade och nya filer

- `data/recipes/<de 200 fasta slugarna>.json`.
- `data/recipes/_reference/foods.json`, `computed.json`.
- `scripts/recipes/author.mjs`, `pantry.mjs`, `runtime.mjs`, `compute.mjs`, `compute.d.mts`, `migration.mjs`, `verify-sql.mjs`, `deployment-plan.mjs`.
- `src/lib/recipes.ts`, `src/lib/recipes.test.ts`.
- `src/lib/types.ts`: endast de sex nya valfria receptfälten.
- `docs/recept/schema.md`, `oversikt.md`, `sql-validering.md`, `slutrapport.md`.
- **Enda nya migration:** `supabase/migrations/20261220100000_0017_recept.sql`.
