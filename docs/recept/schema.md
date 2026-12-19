# Receptformat, version 1

`data/recipes/dishes.json` är oförändrad och styr namn, slug, ordning, kategori och måltid. Varje annan JSON-fil direkt i samma katalog är ett recept: `<slug>.json`. De 200 filerna innehåller 200 klassiska och 182 lättare recept. Underkatalogen `_reference` innehåller revisionsunderlag, inga ytterligare rätter.

## Receptdokument

| Fält | Innehåll |
|---|---|
| `schema_version` | Heltalet 1. |
| `nr`, `slug`, `name`, `category`, `meal_type` | Exakt samma värden som i den fasta listan. |
| `serving_role` | `huvudratt`, `tillbehor`, `bakverk` eller `frukost_mellanmal`. Förhindrar att julbordstillbehör och en kakbit bedöms som en hel middag. |
| `classic` | Varianten enligt tabellen nedan. |
| `lighter` | Samma format plus `summary`, eller `null` när en separat lättare variant inte tillför tillräckligt. |

| Variantfält | Innehåll |
|---|---|
| `servings` | Antal portioner eller bitar för hela satsen. Fyra portioner för mat; exempelvis 24 bitar/bullar för en bullplåt. Samma antal i båda varianterna. |
| `yield_unit` | `portioner` eller `bitar`. En bulle, skorpa eller boll är en bit. |
| `prep_time_min` | Förberedelse inklusive uttrycklig jäsning, blötläggning eller kylning. Uppskattning. |
| `cook_time_min` | Tillagning i minuter; 0 för kalla rätter. Total uppskattad tid är summan av förberedelse och tillagning. |
| `ingredients` | Ordnad lista med `name`, `amount`, `unit`, `weight_g` och valfri `note`. Alla mängder anges i gram, alltså `unit: "g"` och `amount = weight_g > 0`. `note` skiljer exempelvis socker till botten från socker till vaniljkräm. |
| `steps` | 4–8 egna korta steg i grundkatalogen, 4–12 i v8. |
| `summary` | Endast lättare variant: 1–2 meningar om konkreta ändringar, högst 600 tecken. |

Zod-schemat och TypeScript-typerna finns i `src/lib/recipes.ts`. Receptvyn behöver inte läsa hela korpusen i webbpaketet; databasen har recept och ingredienser efter 0017.

## Vikter och livsmedelsnamn

Vikterna gäller hela satsens ätliga råvaror i angivet tillstånd: skalad potatis, putsat kött, benfri fisk och avrunna konserver. Ris och pasta är torra där namnet säger okokt; kokt ris, tortellini, bönor, linser och rödbetor räknas med sin kokta/avrunna vikt. Kokvatten för pasta/potatis används i stegen utan att räknas som kvarvarande ingrediens. För hel kyckling och revben anger stegen också ungefärlig inköpsvikt med ben. Fläsklägg är putsad, utan ben/svål i näringsvikten.

Namn kommer från den verkliga katalogen. Några avsiktliga preciseringar:

- Fetaost näringsmatchas med katalogens `Salladsost fett 22%`, gorgonzola med `Ädelost blågrön mögelost fett 30%`. Det är näringsmässiga närmevärden, inte påståenden om skyddad beteckning eller exakt produkt.
- Rabarbervikten avser redan tillagad osötad rabarber, eftersom den posten finns i katalogen. Pajens steg säger detta.
- Gnocchi görs från potatis, mjöl och ägg. Falafel görs från blötlagda torra kikärtor. Risgrynsgröt använder rundkornigt grötris.
- Kalvkött mals i receptet till Wallenbergare. Fiskbullarnas sås innehåller riktigt kokt hummerkött; ingen obefintlig hummerfond matchas.
- Pokébowl använder tillagad lax. Grill-/stekfett och panering räknas fullt ut; verkligt upptag och svinn har inte provmätts. Gravlaxberäkningen räknar försiktigt hela salt- och sockermängden trots att kryddor skrapas av.

`matchIngredient` från `supabase/functions/_shared/ingredients.ts` återanvänds oförändrad. Skriptet transpilerar befintlig TypeScript i en tempkatalog, läser `foods` och anropar den läsande `match_food`-RPC:n med anon. Anropet som normalt skulle skriva `apply_ingredient_match` fångas upp av en lokal adapter och blir en revisionsrad i JSON; det skickas aldrig till servern. Katalogen läses paginerat. Inga konton skapas.

Den befintliga parsern ignorerar bland annat vatten, små kryddor, jäst, bakpulver, buljong, vaniljsocker och vissa örter med `weight_g = 0`, `food_id = null`, `confidence = high`. Originalvikten finns kvar i receptfilen; rapport och SQL-verifiering följer produktionssemantiken. Framför allt natrium från buljong och lite socker från vaniljsocker underskattas därmed. Noll omatchade ingredienser betyder att matchningen är komplett enligt motorns regler, inte att varje gram krydda ingår i näringen.

Parsern tar också bort ordet färsk, så färskpotatis väljs som `Potatis rå`. `match_food` kan välja en befintlig Viktio-vara när en SLV-vara har exakt samma namn. Den körda ögonblicksbilden använder **191 valda katalogvaror: 178 SLV och 13 Viktio**. Valda UUID:n och källor sparas; ingen SLV-proveniens tillskrivs seedvarorna. Likvärdiga träffars ordning är inte stabilt definierad av befintlig RPC, så en senare ommatchning kan välja en annan lika rankad katalograd. Förbättrad tie-break i `match_food` kräver ett separat jobb utanför denna tilldelning.

## Beräkning och revisionsunderlag

```sh
# author.mjs återskapar äldre texter och skriver över rättelserna i v8-c.
node scripts/recipes/compute.mjs --live # endast läsning från riktig foods/RPC, uppdaterar cache och rapport
node scripts/recipes/compute.mjs        # reproducera från sparad ögonblicksbild, ingen nättrafik
# migration.mjs avser historiska 0017. Kör inte om den vid import av v8.
```

Kör från worktreens rot. Inga paket installeras i projektet. `compute` läser anon-nyckeln internt från befintlig `.env` eller `VITE_SUPABASE_ANON_KEY` och skriver aldrig ut den. Endast den fasta Supabase-adressen används. `.env` ändras inte.

- `_reference/foods.json`: hämtningstid, verkliga valda näringsrader, källregister, matchningsresultat per råtext och den publika befintliga receptlistan. Detta är revisionsdata hämtad från katalogen, ingen syntetisk produktionsdata. Källornas okända versioner förblir `null`.
- `_reference/computed.json`: SHA-256 för exakt korpus, vald vikt/vara/poäng per ingrediensrad samt näring och poäng per portion för alla varianter.
- `docs/recept/oversikt.md`: tabell för alla 200 rätter samt energi- och matchningsavvikelser.

Poäng återanvänder `src/lib/points.ts` med `V2_CONFIG`: kategori, energiundantag, golv, normalisering via `per_amount`, och en decimals avrundning per ingrediensrad före summering. Summan delas med antalet portioner. Näringsämnen summeras utan radavrundning och avrundas till en decimal efter portionsdelning, som `recalculate_recipe`. Saknade näringsfält ger okänd näring och saknad energi ger okända poäng. Saknade sekundära poängfält bidrar med 0 enbart i poängformeln, enligt befintlig motor. Rapporten är ett beräknat närmevärde för valda råvaror; den är inte laboratorieanalys eller provlagning.

## Källa och attribution

Recepttexter och mängder: **Viktio, egna formuleringar och uppskattningar**. Inga recepttexter har hämtats från externa receptsajter.

Näring för de SLV-märkta raderna: **Källa: Livsmedelsverket (CC BY 4.0), version saknas där katalogen saknar version**. [Livsmedelsdatabasen](https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamne/livsmedelsdatabasen), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Exakta källmetadata och eventuell radversion finns i ögonblicksbilden. För Viktio-märkta näringsrader: **Källa: Viktio, egna uppgifter**. Viktios beräknade poäng redovisas separat från näringskällan.

## Databaskontrakt för receptvyn

0017 lägger till `slug`, `variant_of`, `variant_kind`, `lighter_summary`, `steps` och `category` på `recipes`; motsvarande nya fält på klientens `Recipe` är valfria och nullable för äldre recept. Klassisk slug är den fasta slugen, lättare är `<slug>-lattare`. Båda varianterna behåller rättens exakta namn och använder samma bild: `.../media/recipes/<fast-slug>.webp`. Skilj varianterna med `variant_kind`, inte med namn. `variant_of` är den klassiska radens UUID.

`instructions` finns också kvar som steg med radbrytningar. `tags` innehåller kategori, serveringsroll och `bitar`/`portioner`; för bakverk kan gränssnittet därmed visa rätt portionsenhet utan ytterligare kolumn. Totala poängen gäller hela satsen och behöver delas med `servings`. `recipeImageUrl` tar grundslugen, inte variantens suffix.

Migrationen lägger in de beräknade närings-/poängvärdena som startvärden och markerar alla nya ingredienser omatchade. Claude måste ommatcha just de 382 nya raderna efter driftsättning innan receptvyn publiceras. Vid omkörning uppdateras texterna men matchade vikter, beräkningar och ingrediens-ID:n bevaras, inklusive kopplingar till personliga rättningar. Ändringar av receptmängder efter den första driftsättningen behöver en separat granskad datamigration; en återkörning av oförändrad 0017 är inget verktyg för att ändra redan matchade portionsvikter.

## Tillägg från v8

Lägg en fil per rätt i `data/recipes/v8/<slug>.json`. Utelämna `nr` helt. Använd version 1 med befintliga kategorier och måltider, 4–12 steg per variant och 4 portioner för mat. Sluggen består av grupper av a–z med enkla bindestreck mellan grupperna. Även bildnamnet och den lättare variantens suffix måste vara lediga. Kontrollera namn och bildfiler mellan jobben före sammanslagning. Bilden ligger i `media/recipes/<slug>.webp`.

`readCorpus()` läser grundlistan följd av v8-filerna i filnamnsordning. `readCorpus({ includeV8: false })` läser grundlistan. Kommandot `compute.mjs` behåller den fasta korpusens revisionsfiler separat. V8-generatorn validerar alla steg, återanvänder version 1 för övriga fält och beräknar enbart tilläggen i minnet. Den kräver Node 22.18 eller senare med stöd för direkt TypeScript-import.

1. Slå ihop båda receptjobben och stegändringarna innan 0035 tillämpas. Behåll 0017 oförändrad som jämförelse för stegen.
2. Kör `node scripts/recipes/migration-v8.mjs --live` från roten. Anon används för läsning av katalogen och matchning. Utan flaggan används den äldre cachen som bara fungerar om samtliga råtexter redan finns där. Saknade träffar stoppar genereringen.
3. Kontrollera antalet nya varianter och ändrade steg i utskriften. Granska `supabase/migrations/20261228200000_0035_recept_v8.sql` och prova den två gånger lokalt. En tom v8-katalog ger endast bildkopplingar och stegändringar.
4. Ladda upp bilderna med `node scripts/media/upload.mjs recipes` i driftsmiljön. Tillämpa den granskade 0035 en gång. Ommatcha ingredienser för de nya sluggarna inklusive eventuella `-lattare` och kontrollera poäng, näring, bildåtkomst och att inga ingredienser återstår omatchade innan publicering.

Nya rader får beräknade startvärden och ingredienser med status `unmatched` enligt samma modell som 0017. Vid omkörning lämnas redan införda v8-rader orörda. En krock med en främmande slug avbryter transaktionen. Äldre Viktio-rader från 0017 får endast uppdaterade `steps` vid textskillnad. Det äldre fältet `instructions` behåller då sin ursprungliga text. Receptvyn prioriterar `steps`. Ändra aldrig en redan driftsatt migration för senare tillägg.
