# Slutrapport för övningsbiblioteket

Övningsbiblioteket innehåller 121 övningar med egna svenska beskrivningar, steg, vanliga misstag, varianter och muskeluppgifter. De 42 sluggar som finns i 0008 har bevarats. Biblioteket har fritextsökning och filter för muskelgrupp, utrustning, plats och nivå. Övningsbladet nås via biblioteket och informationsknappen i ett pågående pass, inklusive Kom igång. I ett eget pass får konditions- och rörlighetsövningar tidsfält.

Free Exercise DB:s JSON-data omfattas av The Unlicense. Repositoriets README säger uttryckligen att bildrättigheterna måste kontrolleras. Bilddelen avbröts enligt briefen före nedladdning. Appen visar neutrala kategoriikoner för samtliga övningar, och bildanimation samt dess kontroller är utelämnade. [Licensverifiering och citat](licens.md)

## Tester

- `npm run typecheck` och `npx vite build` gick igenom. Vite byggdes med en temporär konfiguration, cache och utdatakatalog utanför worktree.
- `npm test` gav 425 godkända och 37 vilande databastester med lokala Supabase-inställningar för test. Alla 462 tester gick igenom i en separat körning där en temporär PGlite-stub för Storage även användes av de äldre testsviterna. För att köra de valfria databastesterna direkt med `PGLITE_MODULE` behöver `scripts/engine-db.mjs` och `supabase/functions/_shared/__tests__/fas2-data.test.ts` initiera `storage.buckets` och `storage.objects` med RLS innan de läser in 0018. Båda filerna ligger utanför det här jobbets filägande.
- `node scripts/exercises/verify-pglite.mjs /tmp/pglite-viktio-ovningar` körde 0018 två gånger efter 0001–0008 och två gånger efter 0001–0016 i två färska databaser med PGlite 0.6.3, `pg_trgm`, Supabase-roller samt lokala Auth- och Storage-tabeller. Testet jämförde alla 121 inlästa rader mot JSON, bevarade 42 äldre ID:n, en främmande nyckel i `workout_sessions` och en extra övning utanför katalogen. Det verifierade att `media` kan skapas och återanvändas, att båda klientrollerna får läsa och nekas skrivning även med en bred tillåtande policy, att en annan bucket fortfarande är skrivbar enligt sin policy och att `service_role` kan skapa, uppdatera och ta bort mediaobjekt.
- `node src/lib/__tests__/safety-training.pglite.mjs /tmp/pglite-viktio-ovningar` gick igenom, inklusive åldersskydd, sparning av pass, omförsök, rekord och åtkomstkontroll.
- Lokala Chromium-processer avslutades innan testet kunde öppna appen. Klickflödet och det visuella resultatet i webbläsare och iOS/Android återstår att verifiera. Migration 0017 från det parallella jobbet fanns ännu inte här. Körningen med befintlig publik `media`-bucket verifierades med en lokal fixture.

## Ändrade filer

- `data/exercises/*.json` innehåller katalogen och `docs/ovningar/schema.md` beskriver formatet.
- `src/lib/exercises.ts`, `src/lib/exercises.test.ts` och `src/lib/__tests__/safety-training.pglite.mjs` innehåller kataloglogik och tester.
- `src/components/training/exercise-library.tsx`, `src/components/training/starter-session.tsx`, `src/pages/app-traning.tsx` och `src/pages/app-traning-pass.tsx` innehåller biblioteket och ingångar från pass.
- `scripts/exercises/generate-migration.mjs` och `scripts/exercises/verify-pglite.mjs` genererar respektive testar SQL lokalt.
- `supabase/migrations/20261220200000_0018_ovningar.sql` är den enda nya migrationen. Dokumentation finns i `docs/ovningar/`.

## Driftsättning för Claude

1. Granska och kör 0018 enligt projektets vanliga migreringsrutin. Bekräfta att `media` är publik om den redan finns. Kör den sammanslagna migrationsföljden när 0017 finns med.
2. Bygg och driftsätt klienten. Öppna Träning → Övningar, prova att filtrera och följa en variant, öppna därefter instruktioner för en övning i ett pågående pass. Provkör även via iOS och Android om en ny mobilversion ingår.
3. Övningsbilder kan tas upp igen när rättigheterna är dokumenterade för en vald källa. Den här leveransen har inga övningsfiler att ladda upp.

Arbetet ligger ocommittat på `fas5-k3`. Alla databasskrivningar i verifieringen gjordes i lokal PGlite.

## Övningar som visar kategoriikon

- **Styrka (85)** – Armhävningar med fötterna högt, Armhävningar på knä, Armhävningar mot bänk, Smala armhävningar, Armhävningar, Axelpress med hantlar, Lutande bänkpress, Smal bänkpress, Bänkpress, Benpress med ett ben, Benpress, Benspark, Lutande bicepscurl, Bicepscurl med hantlar, Bröstpress i maskin, Bulgarisk utfallsböj, Assisterade chins, Chins, Dips mot stol, Dips i räcke, Enbensmarklyft med hantel, Face pull, Farmers walk, Frontböj, Goblet squat, Golvpress med hantlar, Good morning, Hammercurl, Shrugs med hantlar, Hantelflyes, Lutande hantelpress, Hantelpress, Hantelrodd, Hip thrust, Höftabduktion i maskin, Höftadduktion i maskin, Höftfällning, Enbenshöftlyft, Höftlyft, Kabelflyes, Kettlebell clean och press, Kettlebell clean, Marklyft med kettlebell, Axelpress med kettlebell, Knäböj med skivstång, Knäböj, Koncentrationscurl, Sittande lårcurl, Liggande lårcurl, Latsdrag med neutralt grepp, Latsdrag, Marklyft, Militärpress, Musslan, Omvänd pec deck, Omvända hantelflyes, Pec deck, Pull-ups, Bröststödd hantelrodd, Enarms kabelrodd, Rumänska marklyft, Ryggresning, Sidolyft i kabel, Sidolyft, Sidoutfall, Sittande kabelrodd, Skivstångscurl, Skivstångsrodd, Stationär utfallsböj, Step-up, Sumomarklyft, Superman, Tåhävningar på ett ben, Tåhävningar, Enarms triceps pushdown, Triceps pushdown, Tricepspress över huvudet, Liggande tricepspress, Resa sig från stol, Bakåtutfall, Utfallssteg med hantlar, Utfallssteg, Sittande vadpress, Väggpress, Väggsittning.
- **Bål (12)** – Bird dog, Kabelcrunch, Crunch, Dead bug, Hängande knälyft, Omvänd crunch, Pallofpress, Planka med axelklapp, Plankan, Renegade row, Sidoplanka, Ensidig bärgång.
- **Intervall (6)** – Burpees, Hampelmannen, Hopprep, Enarmssving med kettlebell, Kettlebell swing, Mountain climbers.
- **Kondition (9)** – Crosstrainer, Cykling utomhus, Gång och jogg, Löpning på löpband, Löpning, Motionscykel, Promenad i backe, Promenad, Roddmaskin.
- **Rörlighet (9)** – 90/90 för höften, Barnets position, Bröstryggsrotation på sidan, Bröststretch i dörröppning, Stretch för baksida lår, Höftböjarstretch, Katt och ko, Stående lårstretch, Vadstretch mot vägg.
