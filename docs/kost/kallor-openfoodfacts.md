# Open Food Facts: Sverigeexport för Viktio (v7-a)

## Verklig helkörning 2026-12-19

Samtliga **4 972 452** rader i den officiella exporten genomsöktes. Exporten var **14 264 789 416 byte** komprimerad och daterad **2026-12-18 05:41:31 UTC**. Den slutförda hämtningen startade `2026-12-19T00:56:33.540Z` och avslutades `2026-12-19T01:47:14.361Z`.

| Mått | Resultat |
| --- | ---: |
| Sverige-taggade källposter | 29 580 |
| Accepterade produkter i `openfoodfacts.ndjson` | **26 401** |
| Giltig normaliserad GTIN | **26 265 (99,48 %)** |
| Samtliga fyra kärnfält: kcal, protein, kolhydrater, fett | **25 713 (97,39 %)** |
| Förkastade: saknar namn även efter språk-/generisk reserv | 1 214 |
| Förkastade: saknar användbar deklarerad näring | 1 965 |
| Accepterade med ifyllt `product_name_sv` | 15 541 |
| Accepterade med svenska ingredienser | 5 884 |
| Näringsbas 100 ml | 1 821 |
| Saknar varumärke | 665 |

Andelarna använder accepterade produkter som nämnare. Näringstäckning betyder att fyra fält finns, inte att uppgifterna är laboratorie- eller rimlighetsgranskade. Ofullständig näring och saknad GTIN lämnas uttryckligen okända.

### De 20 vanligaste varumärkena i källans stavning

Kommaavgränsade varumärken räknas var för sig, högst en gång per produkt och exakt stavning. Därför visas exempelvis `ICA` och `Ica` separat. Alias-/skiftlägesnormalisering är ett separat kvalitetssteg för v7-c; raden `brand` bevarar källtexten.

| Varumärke | Produkter |
| --- | ---: |
| ICA | 1 645 |
| Garant | 1 591 |
| Coop | 1 236 |
| Arla | 709 |
| Ica | 529 |
| Eldorado | 455 |
| Kronfågel | 305 |
| Lidl | 287 |
| Scan | 273 |
| Matriket | 209 |
| Axfood | 197 |
| Zeta | 194 |
| ICA Basic | 174 |
| Felix | 165 |
| Findus | 150 |
| Fazer | 147 |
| Estrella | 137 |
| Änglamark | 137 |
| Marabou | 129 |
| Santa Maria | 128 |

### Verifierat på hela dataleveransen

- `fetch`, `convert` och `stats` kördes mot den verkliga fullständiga exporten. Råfilens SHA-256 och antal matchade hämtningens metadata innan resultatfilen ersattes.
- Alla 29 580 råposter kontrollerades även separat mot exakt `en:sweden`; samtliga utmatade ID:n återfanns i råfilen. Namnvalet kontrollerades mot `product_name_sv` där det fanns.
- Alla 26 401 utmatade rader kontrollerades för exakt fältuppsättning, datatyper, ändliga icke-negativa tal/null, käll-URL, licens, ISO-tid och parat nettobelopp/enhet. Samtliga angivna GTIN-kontrollsiffror var giltiga. **0 dubbla käll-ID:n och 0 dubbla normaliserade GTIN** hittades (GTIN jämfördes även med gemensam 14-siffrig utfyllnad).
- Produktantal, näringstäckning och de 20 varumärkena räknades om från själva NDJSON-filen och matchade konverteringsrapporten. En andra fullständig konvertering gav identisk SHA-256 för resultatfilen.
- Ett verkligt avbrott/återstart provades: **34 sparade delar återanvändes**, 817 hämtades och alla 851 delar sammanfogades i ordning. Den slutförda körningen behövde inga automatiska nätomförsök; sådana omförsök testades med simulerat socketfel i Vitest. Ett tidigare försök utan återupptagning bröts efter cirka 9 GB och gav ingen färdig leverans.

Resultat, rådata och verifieringsunderlag finns i `/tmp/viktio-foods/openfoodfacts/`: `openfoodfacts.ndjson`, `sweden.raw.ndjson`, `fetch.json`, `conversion.json`, `stats.json`, `audit.json`, `audit-script.mjs` och körloggar. Kontrollsummor finns i metadata-/auditfilerna. Inga produktdata har lagts i git. Behåll dessa filer tillsammans vid kopiering till beständig lagring.

## Omfattning

Skript: `scripts/foods/openfoodfacts.mjs`, Node.js 22 eller senare, enbart inbyggda Node-moduler. Inga konton, miljöhemligheter eller databasanslutningar används. Inga servrar/databaser ändras.

Källan är [OFF:s officiella fullständiga JSONL-export](https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz). Alla rader genomsöks, och en produkt väljs bara om arrayen `countries_tags` innehåller exakt `en:sweden`. Detta omfattar även importerade varumärken och produkter som säljs i flera länder. Streckkodsprefix används inte som landfilter.

**Detta är samtliga Sverige-taggade poster i en OFF-ögonblicksbild, inte ett bevisat komplett register över den svenska marknaden.** OFF:s landstaggar, namn och näringsuppgifter kan vara felaktiga, ofullständiga eller inaktuella. Saknade svenska namn ersätts med källans originalnamn/engelska namn, utan maskinöversättning. Statistik redovisar hur många accepterade poster som faktiskt har `product_name_sv`.

## Tillstånd, licenser och attribuering

Kontrollerat 2026-12-19:

- [OFF:s användnings- och återanvändningsvillkor](https://world.openfoodfacts.org/terms-of-use#re-use), avsnitt **Terms and conditions for re-use → Licences** tillåter återanvändning: ”including commercial use”. **Authorship and attribution** kräver licensangivelse och att återanvändare ”attribute the authorship to Open Food Facts”. **Share Alike** kräver samma villkor för bearbetningar. Webbversionen gav botmeddelande i läsverktyget; hela villkorstexten lästes i [OFF:s officiella källfil](https://github.com/openfoodfacts/openfoodfacts-web/blob/main/lang/en/texts/terms-of-use.html), samma rubriker.
- [OFF:s licensdokumentation](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/), **Understanding and being compliant with our data licences**, skiljer mellan databas (ODbL), individuellt innehåll (DbCL) och produktbilder (CC BY-SA). Raderna anger därför `license: "ODbL-1.0"`; innehållslicensen **DbCL 1.0** ska också visas och följa med en publicerad dataleverans.
- [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), **3.1** tillåter bland annat kommersiell extraktion och bearbetning. **4.2** reglerar licensmeddelanden vid distribution; **4.3** kräver käll-/licensmeddelande vid offentlig användning av utdata; **4.4** reglerar share-alike för bearbetad databas; **4.6** kräver tillgång till en maskinläsbar bearbetad databas eller fullständigt ändringsunderlag. Enbart källtagg per rad uppfyller alltså inte hela licensen.
- OFF:s villkor **Licence restriction** reserverar tredje mans rättigheter, särskilt i förpackningsbilder. `image_url` lämnas alltid `null`: formatet saknar separat bildlicens, fotograf och bildattribuering. Bilder kräver ett separat genomarbetat bildflöde innan de visas.

Visa i appens källinformation för varje OFF-produkt:

> Källa: Open Food Facts. Databas: ODbL 1.0. Innehåll: DbCL 1.0. Uppgifterna har normaliserats av Viktio. Hämtad: [datum].

Länka **Open Food Facts** till radens `source_url`, **ODbL 1.0** till [databaslicensen](https://opendatacommons.org/licenses/odbl/1-0/) och **DbCL 1.0** till [innehållslicensen](https://opendatacommons.org/licenses/dbcl/1-0/). Ange också OFF på en lättillgänglig gemensam källsida med länk till [Open Food Facts](https://world.openfoodfacts.org/). Viktios beräknade poäng ska hållas isär från källans näringsdeklaration.

**Före offentlig användning/sammanslagning:** ordna den maskinläsbara tillgång som ODbL 4.6 kräver och dokumentera vilken databas/ändringsmängd som omfattas. Blanda inte in data vars licens hindrar ODbL-delning i en bearbetad OFF-databas. ODbL 4.5 skiljer mellan bearbetad och kollektiv databas; ett separat källfält räcker inte för att bevisa att en sammanslagning är kollektiv. v7-c/Claude behöver avgöra och dokumentera hur OFF-lagret kan hållas licensmässigt korrekt tillsammans med Dabas/Validoo och andra källor. Ingen kontakt med OFF eller publicering har gjorts i detta jobb.

## Hämta, konvertera och uppdatera

Från projektroten:

```sh
node scripts/foods/openfoodfacts.mjs fetch
node scripts/foods/openfoodfacts.mjs convert
node scripts/foods/openfoodfacts.mjs stats
```

Standardkatalog: `/tmp/viktio-foods/openfoodfacts/` (utanför git). Varje kommando accepterar en alternativ datakatalog som sista argument. Kör inte flera kommandon samtidigt mot samma katalog. Katalogen är temporär; kopiera en färdig leverans till beständig lagring innan `/tmp` städas.

| Fil | Innehåll |
| --- | --- |
| `sweden.raw.ndjson` | Oförändrade JSON-rader för alla Sverige-taggade produkter, även senare förkastade |
| `fetch.json` | Käll-URL, slutlig export-URL, ETag, Last-Modified, start-/sluttid, byteantal, SHA-256 för hela komprimerade exporten och den sparade råfilen, globalt radantal och Sverigeantal |
| `openfoodfacts.ndjson` | Accepterade produkter, exakt `viktio-food-v1`, en produkt per rad |
| `export-parts/<ögonblicksbild>/` | Återupptagbara komprimerade 16 MiB-delar och manifest med export-URL, ETag, filstorlek och licens; högst cirka 14,3 GB för aktuell export |
| `conversion.json` | Accepterade/förkastade antal, GTIN-/näringstäckning, svenska namn, 100ml-antal och de 20 vanligaste varumärkena |

Hela gzip-exporten strömmas genom dekomprimering och exakt landfiltrering; den globala exporten sparas inte okomprimerad på disk. Komprimerade range-delar sparas för återupptagning. Om exportvärden erbjuder byteintervall och ETag används högst åtta samtidiga range-anrop med 16 MiB per del och `If-Match`. Varje svar måste ha HTTP 206, förväntat `Content-Range` och oförändrad ETag. Annars avbryts hämtningen utan att kringgå HTTP-fel eller rate limits. Endast tillfälliga socket-/anslutningsfel får högst två omförsök med kort fördröjning, mot samma byteintervall och ETag. Värdar utan rangestöd läses sekventiellt. Minnet begränsas av de åtta delarna och strömbuffertar/största produktraden, inte av hela exporten. Konverteringen håller bara ett ID per accepterad produkt samt varumärkesräknare i minnet.

Alla anrop använder `User-Agent: Viktio/1.0 (+https://viktio.vibogruppen.se)`. Ingen automatisk sök-API-reserv används: OFF:s [utvecklarguide, avsnittet om sökexemplet](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/finding-healthy-breakfast-cereals/) hänvisar massuttag till exporten och varnar för avstängning vid sökbaserad extraktion. Om exporten är otillgänglig, försök igen senare. [OFF:s egen guide för bulkhantering](https://blog.openfoodfacts.org/en/news/food-transparency-in-the-palm-of-your-hand-explore-the-largest-open-food-database-using-duckdb-%F0%9F%A6%86x%F0%9F%8D%8A) använder samma JSONL-export.

Filer skrivs först till `.part` och byter namn efter slutförd ström. Gzip-integritet och HTTP-längd kontrolleras; konvertering verifierar råfilens SHA-256 och antal mot `fetch.json` innan resultatfilen ersätts. Upprepad konvertering använder samma hämtningstid och ger samma produktrader. Ett avbrott kan lämna `.part`; nästa körning skriver över den. Färdiga delar i `export-parts/` återanvänds vid nytt `fetch` med identisk export-URL, ETag, filstorlek och delstorlek. En ny ögonblicksbild får en separat cachekatalog. Delar med fel längd hämtas om; den sammanfogade strömmens gzip-integritet kontrolleras alltid. Cachen kan rensas efter verifierad konvertering om utrymme behövs, men då förloras möjligheten att återanvända nedladdningen. Behåll råfil, metadata och slutresultat tillsammans. Befintliga färdiga resultat behålls vid ström-/valideringsfel. Bevara samtliga färdiga filer tillsammans för spårbarhet.

Gör ett nytt fullständigt `fetch` följt av `convert` för uppdatering. Det fångar även borttagna produkter; ingen inkrementell hopslagning av gamla NDJSON-rader görs. Vid senare databasimport ska v7-c hantera ändrade/borttagna poster, dubbletter mellan källor och kvalitetsgranskning. `fetched_at` är hämtningens starttid, inte produktens ändringsdatum; exportens egen `Last-Modified` finns separat i metadata.

## Fält och beräkningsregler

- Namnordning: `product_name_sv`, `product_name`, `product_name_en`, `generic_name_sv`, övriga lokaliserade `product_name_<språkkod>` i stabil nyckelordning, `generic_name`, `generic_name_en` och slutligen övriga lokaliserade generiska namn. OFF:s tvåställiga språkkoder inklusive `xx` stöds; felsöknings-/importfält används inte. Inget påhittat svenskt namn. Svenska ingredienser tas enbart från `ingredients_text_sv`.
- `external_id` behåller OFF:s `code` (alternativt `_id`). GTIN-8 och UPC-A valideras och vänsterutfylls med nollor till 13 siffror; GTIN-13/14 behålls efter kontroll av kontrollsiffra. Ogiltig GTIN blir `null`, inte en reparerad identifierare.
- `quantity` bevaras som källtext. Entydig enkel vikt/volym och multipack som `6 x 250 ml` normaliseras till g/ml. Tvetydig text får okänd nettomängd, om inte OFF lämnar ett positivt `product_quantity` med explicit g/ml-enhet. Ingen densitet antas.
- **Verklig export 2026 använder nutrition v3.** Konverteringen läser `nutrition.input_sets` med `preparation: as_sold`, prioritet tillverkare → förpackning → USDA och därefter direkt 100g/100ml före annan referens. Gram normaliseras från g/mg/µg/kg; energi från explicit kJ/kcal. Portionsvärden används bara med positiv uttrycklig referensmängd och g/ml/kg/l-enhet; ingen densitet antas. Olika g-/ml-baser blandas aldrig i samma rad. En uttrycklig näringsbas går före förpacknings-/kategoriheuristiken. Ett `aggregated_set` får vara reserv endast om det gäller `as_sold` och varje näringsfält anger en av dessa icke-estimerade källor. Förberedda/tillagade aggregat används aldrig som såld vara. Se [OFF:s v3-schema](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/ref/schemas/product_nutrition_v3.yaml) och [OFF:s referens för källprioritet och normalisering](https://openfoodfacts.github.io/openfoodfacts-server/dev/ref-perl-pod/ProductOpener/Nutrition.html).
- **Kvalitetsavgränsning:** v3-uppgifter med `source: estimate` (t.ex. beräknade från ingredienser), okända käll-/näringsenheter, enbart `value_computed` och gränsvärden med `<`/`>` tas inte in som deklarerade numeriska värden. De saknar representation för sin osäkerhet i `viktio-food-v1` och blir okända fält; en produkt som då saknar alla åtta näringsfält räknas under `missing_nutrition`. Råfilen behåller originaluppgifterna för v7-c:s granskning. Cirka-värden (`~`) från en deklarerad källa behålls. Detta innebär att det accepterade resultatet är en konservativ delmängd av alla källposter med något beräknat näringsvärde.
- Äldre format stöds via oförberedda `nutriments.*_100g`, aldrig `_serving` eller `_prepared_100g`. OFF använder samma fältnamn för 100 g och 100 ml. kcal föredras; annars används kJ / 4,184. Generiska `energy_100g` är normaliserade kJ oavsett `energy_unit`, som avser ursprunglig inmatning. Se [OFF:s v2-schema](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/ref/schemas/product_nutrition.yaml).
- Salt föredras; annars natrium i gram × 2,5. Nollor bevaras; saknade, negativa, icke-finita och ogiltiga värden blir `null`. Inga saknade makron fylls med nollor.
- Volymförpackning ger `basis: "100ml"`. Viktförpackning ger `100g`, även för dryckespulver. Vid okänd förpackningsenhet används explicit volymportion eller `en:beverages` utan torr-/pulverkategori som indikation på 100 ml. Övrigt blir `100g`. Detta är en dokumenterad heuristik; källan lämnar inte alltid en uttrycklig 100ml-markering. Koncentrat och blandade kategorier kan behöva manuell granskning.
- Produkter utan namn, ID eller samtliga åtta näringsfält förkastas och räknas. Varje förkastad rad får sin första tillämpliga orsak; orsakerna summerar till antal förkastade. Delvis näring får följa med till v7-c:s kvalitetskontroll. Fysikaliskt orimliga men positiva värden granskas där, inte genom tyst korrigering här.
- Samma OFF-ID två gånger stoppar konverteringen i stället för att godtyckligt välja en rad. Dubbletter mellan källor är v7-c:s ansvar; jämför även likvärdiga GTIN-13/14 med gemensam vänsterutfyllning till 14 siffror.
- `stats` läser själva resultatfilen på nytt. Andelarna avser accepterade produkter; komplett näring betyder icke-null kcal, protein, kolhydrater och fett (verkliga nollor räknas). Varumärken delas vid kommatecken, räknas högst en gång per produkt och behåller källans stavning/skiftläge. En produkt kan därför räknas under flera varumärken.

## Validering

Projektkontroller 2026-12-19: `npm run typecheck` passerade. Hela Vitest-körningen via temporär Vite-konfiguration gav **1 073 godkända och 47 överhoppade tester**, varav **20 godkända OFF-tester**. Vite-bygget passerade med varning för stora JavaScript-paket. De överhoppade testerna redovisas inte som verifierade.

`openfoodfacts.test.mjs` använder små syntetiska fixtures (`products.json`, `modern.json`) för gränsfall; de är inte riktiga produktpåståenden och ingår inte i produktionsdata. `real-v3.json` är däremot en projektion av en verklig Sverige-taggad exportpost (GTIN 0013409516645) med bevarade inmatade näringsvärden och käll-/licensmetadata; den verifierar schemaändringen i den faktiska exporten. Testerna har en egen fält-/typvaliderare enligt briefen eftersom `format.mjs` skrivs av v7-c.

Testerna täcker svenska namn/fallback, enheter och multipack, GTIN-8/12/13/14 och felaktig kontrollsiffra, kJ/kcal, natrium/salt, verklig nollnäring, ofullständig/ogiltig näring, portions-/tillagade fält, exakta landstaggar, orsakskoder, statistik samt hela lokala gzip → filter → NDJSON-flödet. Även v3-källprioritet, explicita ml-/g-baser, portionsnormalisering, tillagad kontra såld vara, osäkra enheter/estimat, HTTP-fel, trunkerad gzip, nätavbrott med begränsat omförsök, återupptagning från disk, trunkerad cache, ändrad råfil och samtidiga range-svar i annan färdigordning/ändrad ETag/rate limit testas.

Projektets ordinarie Vite-konfigurationsladdare försöker skriva en temporär fil i den delade `node_modules`-symlänken. Den är skrivskyddad i denna arbetskopia. För verifiering skapades `/tmp/viktio-off-vite.config.mjs` som kopia av projektets konfiguration med absoluta import-/src-sökvägar och `cacheDir` i `/tmp`; inga projektinställningar eller beroenden ändrades. Följande körningar redovisas med den avvikelsen:

```sh
npm run typecheck
npm test -- --config /tmp/viktio-off-vite.config.mjs --no-cache
npx vite build --config /tmp/viktio-off-vite.config.mjs
```

Motsvarande tillfälliga konfiguration kan återskapas med projektets befintliga `node scripts/verify-data.mjs test` respektive `node scripts/verify-data.mjs build`.

Inga migrationer ingår och PGlite behövs inte för detta jobb. Ingen databasimport, appvisning av attribuering eller mobilkörning verifieras här. Claude behöver granska dataleverans/licensupplägg, integrera v7-c:s gemensamma validerare och importera efter kvalitetskontroll. Ändringar i app, databas och andras skript ingår inte i tilldelningen.

Vid v7-c:s import behöver `source: openfoodfacts` kopplas till befintlig källslug `open_food_facts`, `gtin` till produktens streckkod och `fetched_at` till `source_fetched_at`. Bevara produktens `source_url`, licens och explicita 100g-/100ml-bas. Någon sådan import eller ändring av appens källvisning ingår inte här.
