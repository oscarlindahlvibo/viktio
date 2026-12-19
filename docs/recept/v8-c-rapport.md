# v8-c – sökning, receptsteg, bilder och import

## Resultat och avgränsning

Arbetskopian har 200 egna JSON-recept och 182 lättare varianter. Alla 200 filer har gåtts igenom med en kontroll av stegen och riktad granskning av delmoment. 71 rätter har fått nya steg i totalt 134 varianter. Inga ingredienser, mängder eller sammanfattningar har ändrats. Ingen provlagning har gjorts. De 18 ytterligare filer som briefens antal förutsatte finns inte i grundkatalogen.

Sökningen i `src/pages/app-recept.tsx` hämtar synliga recept i sidor om 250 med ingredienser. `src/lib/recipe-synonyms.ts` söker i båda varianternas namn, kategorier, taggar och ingrediensrader. Alla sökord måste matcha. Antal namnträffar prioriteras, därefter direkta namnträffar och vald sortering. Accenter tas bort även från å, ä och ö. Det kan ge bredare delordsträffar. Ingen RPC eller 0034 behövdes. Testerna finns i `src/lib/recipe-synonyms.test.ts`. Plankstek och lövbiff testades med exempelnamn. De nya katalogfilerna saknades i denna arbetskopia.

## Synlighet och bilder

Anon gav 393 läsbara rader, varav 382 med bild och 11 utan. Separata filter på hidden och koket.se gav vardera noll rader. Anon kunde läsa inbäddade ingredienser. Kontroll av dolda importer kräver därför en behörig läsning av Claude.

* Behåll de elva synliga Viktio-rätterna från 0003. Nya bilder har genererats och granskats visuellt. Samtliga är WebP i 1024 × 1024 under 200 kB.
* Behåll de fyra dubbletterna från 0021 dolda för tidigare länkar. 0035 återanvänder motsvarande katalogbilder för Tonfisksallad, Räksmörgås, Röd linssoppa och Havregrynsgröt med bär.
* Behåll den importerade planksteken dold enligt uppgiften från Claude och visa en egen v8-rätt när den finns. Kontrollera de tre externa bildadresserna med behörig läsning, ta bort externa bildlänkar och ersätt importer med egna recept där det behövs. De tre radernas identiteter och ägarskap gick inte att bekräfta. Ingen extern bild har hämtats eller återanvänts. Radera inga användarrecept eller historiklänkar.

### Nya filer i media/recipes

- Kycklinggryta med kikärtor – `kycklinggryta-kikartor.webp`
- Lax med quinoa och broccoli – `lax-quinoa-broccoli.webp`
- Ägg och keso frukost – `agg-keso-frukost.webp`
- Bolognese med fullkornspasta – `bolognese-fullkornspasta.webp`
- Grekisk yoghurt med bär och nötter – `grekisk-yoghurt-bar-notter.webp`
- Kycklingkebab med ris – `kycklingkebab-ris.webp`
- Torsk med potatis och dillås – `torsk-potatis-dillas.webp`
- Keso pannkakor – `keso-pannkakor.webp`
- Svartbönsgryta – `svartbonsgryta.webp`
- Kycklingsallad med avokado – `kycklingsallad-avokado.webp`
- Ugnsrostade rotfrukter med kalkon – `rotfrukter-kalkon.webp`

## Ändrade recept i data/recipes

- Äppelpaj – `appelpaj.json` (klassisk, lättare)
- Biff Stroganoff med ris – `biff-stroganoff.json` (klassisk, lättare)
- Blåbärspaj – `blabarspaj.json` (klassisk, lättare)
- Broccolipaj – `broccolipaj.json` (klassisk)
- Burritobowl med kyckling – `burrito-bowl.json` (klassisk, lättare)
- Butter chicken med ris – `butter-chicken.json` (klassisk, lättare)
- Chili con carne med ris – `chili-con-carne.json` (klassisk, lättare)
- Dillkött med kokt potatis – `dillkott.json` (klassisk, lättare)
- Entrecôte med bearnaisesås och klyftpotatis – `entrecote-bearnaise.json` (klassisk, lättare)
- Stekt falukorv med stuvade makaroner – `falukorv-stuvade-makaroner.json` (klassisk, lättare)
- Fiskbullar i hummersås med ris – `fiskbullar-hummersas.json` (klassisk, lättare)
- Fiskgratäng med potatismos – `fiskgratang.json` (klassisk, lättare)
- Fiskpinnar med potatismos – `fiskpinnar-potatismos.json` (lättare)
- Fläskfilé med svampsås och potatis – `flaskfile-svampsas.json` (klassisk, lättare)
- Fläskkotlett med äpple och lök – `flaskkotlett-apple.json` (klassisk, lättare)
- Flygande Jakob – `flygande-jakob.json` (klassisk, lättare)
- Fyllda paprikor med köttfärs och ris – `fylld-paprika.json` (klassisk, lättare)
- Grön curry med kyckling – `gron-curry.json` (klassisk, lättare)
- Hackebiff med lök och gräddsås – `hackebiff.json` (klassisk, lättare)
- Kåldolmar med gräddsås – `kaldolmar.json` (klassisk, lättare)
- Kalops med kokt potatis och rödbetor – `kalops.json` (klassisk)
- Kålpudding med gräddsås och lingon – `kalpudding.json` (klassisk, lättare)
- Kanelbullar – `kanelbulle.json` (klassisk, lättare)
- Kardemummabullar – `kardemummabulle.json` (klassisk, lättare)
- Ugnsbakad kassler med ananas och ris – `kassler-ananas.json` (klassisk, lättare)
- Kikärtscurry med spenat – `kikartscurry.json` (klassisk, lättare)
- Kokt lax med dillsås – `kokt-lax-dillsas.json` (klassisk, lättare)
- Korv Stroganoff med ris – `korv-stroganoff.json` (klassisk, lättare)
- Köttbullar med potatismos och lingon – `kottbullar-potatismos.json` (klassisk, lättare)
- Köttfärslimpa med gräddsås och potatis – `kottfarslimpa.json` (klassisk, lättare)
- Pasta med köttfärssås och grönsaker – `kottfarssas-pasta.json` (klassisk, lättare)
- Kycklinggryta med paprika och ris – `kyckling-ris-gryta.json` (klassisk, lättare)
- Kycklingspett med jordnötssås – `kyckling-satay.json` (klassisk, lättare)
- Kyckling tikka masala med ris – `kyckling-tikka.json` (klassisk, lättare)
- Kyckling i currysås med ris – `kycklinggryta-curry.json` (klassisk, lättare)
- Ugnsstekt lammstek med potatis och gräddsås – `lammstek-potatis.json` (klassisk, lättare)
- Lasagne – `lasagne.json` (klassisk, lättare)
- Teriyakilax med ris och broccoli – `lax-teriyaki.json` (klassisk, lättare)
- Pasta med lax och spenat – `laxpasta-spenat.json` (klassisk, lättare)
- Sallad med varmrökt lax – `laxsallad.json` (klassisk, lättare)
- Linsgryta med kokosmjölk – `linsgryta.json` (klassisk, lättare)
- Lussekatter – `lussekatter.json` (klassisk, lättare)
- Lutfisk med vit sås, ärtor och potatis – `lutfisk.json` (klassisk, lättare)
- Makaronilåda – `makaronilada.json` (klassisk, lättare)
- Minestrone – `minestrone.json` (klassisk)
- Moussaka – `moussaka.json` (klassisk, lättare)
- Ost- och skinkpaj – `ost-och-skinkpaj.json` (klassisk)
- Oxjärpar med gräddsås – `oxjarpar.json` (klassisk, lättare)
- Pasta carbonara – `pasta-carbonara.json` (klassisk, lättare)
- Pasta med laxsås – `pasta-laxsas.json` (klassisk, lättare)
- Pasta med kyckling och pesto – `pasta-pesto-kyckling.json` (klassisk, lättare)
- Pasta med räksås – `pasta-skagen.json` (klassisk, lättare)
- Pastasallad med kyckling – `pastasallad.json` (klassisk, lättare)
- Pizza margherita – `pizza-margherita.json` (klassisk, lättare)
- Hemgjord pizza med skinka – `pizza-skinka.json` (klassisk, lättare)
- Quiche Lorraine – `quiche-lorraine.json` (klassisk)
- Rabarberpaj – `rabarberpaj.json` (klassisk, lättare)
- Vitlöksräkor med ris – `rakor-vitlok.json` (klassisk, lättare)
- Röd curry med räkor – `rod-curry-rakor.json` (klassisk, lättare)
- Panerad sej med remouladsås – `sej-panerad.json` (klassisk, lättare)
- Semla – `semla.json` (klassisk)
- Sillsallad – `sillsallad.json` (klassisk, lättare)
- Spaghetti bolognese – `spaghetti-bolognese.json` (klassisk, lättare)
- Stekt strömming med potatismos – `stekt-stromming.json` (lättare)
- Stuvad spenat med ägghalvor och potatis – `stuvad-spenat-agg.json` (klassisk, lättare)
- Pokébowl med lax – `sushi-bowl.json` (klassisk, lättare)
- Torsk med spenat och ägg i ugn – `torsk-spenat-ugn.json` (klassisk, lättare)
- Torsk i ugn med tomat och oliver – `torsk-ugn-tomat.json` (klassisk, lättare)
- Ugnsbakad lax med romsås – `ugnsbakad-lax-romsas.json` (klassisk, lättare)
- Vegetarisk lasagne – `vegetarisk-lasagne.json` (klassisk, lättare)
- Wallenbergare med potatismos och ärtor – `wallenbergare.json` (klassisk, lättare)

## Verifiering

- `npm run typecheck` gick igenom. Standardkommandona för Vitest och Vite stoppades när Vite försökte skriva konfigurationen i den delade symlänken `node_modules/.vite-temp`. Jag körde med `--configLoader runner` och en temporär Node-förladdning som satte `globalThis.__dirname=process.cwd()` för befintlig Vite-konfiguration. Vite byggde till /tmp. Vitest med `--no-cache` gav 1 097 godkända, 47 överhoppade och ett fel i `src/lib/recipes.test.ts:47`. Alla söktester gick igenom. Ingen manuell körning i webbläsare eller mobil.
- Enda testfelet gäller kontrollsumman för de 200 grundrecepten. Filen `data/recipes/_reference/computed.json` ligger utanför tilldelningen. Efter jämförelse med Git är `steps` det enda ändrade fältet i receptfilerna. Lokal omberäkning med `compute({corpus,persist:false})` gav exakt samma resultat som hela fältet `recipes` i revisionsfilen.
- PGlite installerades i /tmp/pglite-v8c. Körde alla befintliga migrationer 0001–0033 i ordning med pg_trgm och stubbar för anon, authenticated, service_role, auth.users, auth.uid, auth.role, storage.buckets, storage.objects och storage.foldername. Körde därefter 0035 med två tillfälliga JSON-filer utan nr, baserade på lasagne och entrecôte. Generatorn provades med både cache och läsande live-matchning. Tre nya varianter fick positiva poäng och den lättare fick rätt förälder. En privat slugkrock avbröt importen utan att skriva över den privata raden. Efter flytt av testsluggen och import ändrades ett poängvärde lokalt och hela recept- och ingredienstabellerna jämfördes före och efter omkörning, utan skillnad.
- Testfilerna togs bort och slutlig 0035 genererades om. Ny PGlite-körning från tom databas med 0001–0033 och 0035 två gånger gav 397 recept med bildadresser, varav fyra dolda. Alla 134 steguppsättningar kontrollerades. Befintliga receptfält utom steg, bild och teknisk ändringstid jämfördes med läget före import. Ingen skarp skrivning, uppladdning eller ommatchning gjordes.

## Till Claude före driftsättning

1. Uppdatera endast `corpus_sha256` i `data/recipes/_reference/computed.json` efter kontroll av grundkatalogen. I denna arbetskopia är rätt värde `9af5d4974f0aad97b737130888992ec1ed67f1cf8adfe5b12be4635081d708ed`. Kör testerna igen. Kör inte author.mjs eftersom det återställer gamla steg.
2. Slå ihop v8-a och v8-b, kontrollera även bildnamn mot de elva nya filerna ovan och kör `node scripts/recipes/migration-v8.mjs --live`. Nuvarande `supabase/migrations/20261228200000_0035_recept_v8.sql` innehåller 0 nya varianter, 134 ändrade steguppsättningar och 15 bildkopplingar. Granska antalet tillägg och validera den sammanslagna SQL-filen på nytt.
3. Följ [schema.md](schema.md) för bilduppladdning, driftsättning och ommatchning av enbart de nya raderna. Kontrollera de dolda importerna och sök efter plankstek och lövbiff i den färdiga appen.

Övriga ändrade filer är `scripts/recipes/compute.mjs`, `scripts/recipes/migration.mjs`, nya `scripts/recipes/migration-v8.mjs`, `docs/recept/schema.md` samt denna rapport. Ingen commit eller push.
