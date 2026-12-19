# Livsmedelsregistret

## Månadskörning

1. **Hämta** en ny ögonblicksbild per godkänd källa enligt respektive källskript. Dokumentera datum, version och rättigheter. Lägg råfiler utanför git, exempelvis i `/tmp/viktio-foods/openfoodfacts/`. Hämta inga butikssortiment. Dabas och Validoo kräver separat klartecken för återanvändning och sammanslagning.
2. **Konvertera** med respektive källas konverterare. Lägg en aktuell `<källa>.ndjson` per källa i dess katalog. Arkivera äldre körningar utanför indatakatalogen. Varje rad följer `ViktioFoodV1` i `scripts/foods/format.mjs`, inklusive käll-ID som sträng, licens, produktlänk och hämtningstid med tidszon. Använd null för okända värden. Ta bara med bildadresser när visning är tillåten.
3. **Slå ihop** med kommandona nedan. Kontrollera rapporten och granska konflikter samt avslag före import. Jämför antal mot förra månaden. Avbryt vid oväntade tapp, oklar licens eller ofullständig hämtning.
4. **Importera** efter granskning och säkerhetskopiering. Kör migrationerna i ordning till och med 0032 före appuppdateringen. Testa SQL-filen lokalt först. Kör sedan hela den färdiggenererade filen i en transaktion med behörig databasroll, exempelvis `psql -X -v ON_ERROR_STOP=1 --single-transaction -f /tmp/viktio-foods/merge/import.sql` mot vald databas. Kontrollera antalet registervaror, näringsrader, källänkar, sökning och några kända streckkoder. Spara rapport, indata och godkänd export utanför git för spårbarhet.

```sh
node scripts/foods/merge.mjs
cat /tmp/viktio-foods/merge/report.json
node scripts/foods/import.mjs > /tmp/viktio-foods/merge/import.sql
```

Alternativt anger man indatarot och målkatalog till merge och sökväg till registerfilen till import. Exempel för lokala tester med syntetiska produkter:

```sh
node scripts/foods/merge.mjs scripts/foods/fixtures/merge /tmp/viktio-foods/merge/test
node scripts/foods/import.mjs /tmp/viktio-foods/merge/test/register.ndjson > /tmp/viktio-foods/merge/test/test.sql
```

Importera aldrig testfilen i produktion.

## Urval och spårbarhet

Merge läser NDJSON en katalognivå under roten. Målkatalogen, merge, råfiler med suffixet `.raw.ndjson` och pågående hämtningar med suffixet `.part` undantas. Varje godtagbar GTIN-8 och UPC-A får inledande nollor till 13 siffror. GTIN-14 med inledande nolla motsvarar GTIN-13. Fel kontrollsiffra eller saknad kod ger avslag. Basvaror utan kod hanteras fortfarande av Livsmedelsverkets separata import.

Dabas, Validoo, Open Food Facts och Livsmedelsverket prioriteras i den ordningen, nyast först inom varje källa. Varje ifyllt produktfält pekar via ett nollbaserat index i `field_sources` på en post i `field_sources.records`. Där finns källa, ID, licens, länk och tid. Nettomängd och enhet hämtas tillsammans. Näringsvärden blandas aldrig mellan 100 g och 100 ml. Ingen densitet antas av importen.

Energin jämförs med 4 × protein + 4 × kolhydrater + 9 × fett. Avvikelsen får vara högst 15 procent av deklarerade kcal. Saknade makron får kompletteras före slutkontroll. Summan av dessa makron får vara högst 100 g per 100 g och salt högst 100 g. Socker får inte överstiga kolhydrater, mättat fett får inte överstiga fett. Natrium härleds som 400 mg per gram salt. Fiber och alkohol kan förklara energiavvikelser som kräver granskning.

- `rejected.ndjson` innehåller avvisade indatarader med felorsak, fil och postnummer.
- `register.ndjson` innehåller en rad per kvarvarande GTIN, även grupper som underkänts vid slutkontrollen. Endast `approved` går till SQL.
- `report.json` räknar extra giltiga indatarader per GTIN som dubbletter och varje fält med olika värden som en konflikt. En rad kan ha flera felorsaker.

## Databaskontroller

Kontrollera före 0032 att följande fråga ger noll rader. Befintliga dubbletter behöver granskas manuellt. Migrationen raderar inga rader.

```sql
SELECT barcode, count(*) FROM public.foods
WHERE barcode IS NOT NULL GROUP BY barcode HAVING count(*) > 1;
```

SQL genereras i block om högst 1 000 produkter. Bara ägarlösa, godkända registerposter med status imported utan kanonisk hänvisning uppdateras vid streckkodskollision. Andra poster, även äldre seedvaror och verifierade användarvaror, behåller sina uppgifter. Antalet importerade kan därför understiga antalet godkända. Kollision mellan samma käll-ID och olika GTIN kan stoppa transaktionen via indexet från 0005. Utred källan innan omkörning. Utgångna produkter raderas inte automatiskt.

```sql
SELECT count(DISTINCT f.id) AS varor, count(n.id) AS naringsrader
FROM public.foods f LEFT JOIN public.food_nutrition n ON n.food_id=f.id
WHERE f.quality='approved';
```

## Licenser före publicering

[Open Food Facts licensguide, avsnittet Understanding and being compliant](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/tutorials/license-be-on-the-legal-side.md) anger ODbL för databasen, DbCL för innehållet och CC BY-SA 3.0 för bilder med möjliga ytterligare rättigheter. Visa produktkälla och licens i appen. Enligt [ODbL 1.0, §§ 4.2–4.6](https://opendatacommons.org/licenses/odbl/1-0/) gäller även krav på vidarelicensiering och maskinläsbar tillgång när en bearbetad databas används offentligt. Säkerställ kompatibla rättigheter för varje källa och erbjud mottagarna databasen eller ändringarna enligt § 4.6 före publicering. Håll användaruppgifter utanför exporten. Registrering av en källa i food_sources ger ingen licens.
