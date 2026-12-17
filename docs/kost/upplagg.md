# Kostupplägg · v5-d

Kod och lokal testning: 2026-12-17. Ändringarna är ocommittade på `v5b-k1`. Ingen databas eller server har uppdaterats.

## Modell och beräkningar

Ett räknesätt sparas i `user_goals.tracking_mode`: `points`, `carbs` eller `calories`. Fasta sparas separat. Standard är Poäng och ingen fasta. Inställningarna påverkar visning och härledda mål; befintliga poäng, näringsögonblicksbilder och dagboksrader skrivs inte om vid byte.

Energi hämtas från befintligt `user_goals.calorie_target`, som beräknas av `computeGoals` i `src/lib/goals.ts` och funktionerna i `src/lib/health.ts`. Ingen ny BMR-, TDEE- eller underskottsformel införs. Saknade mål visas som okända. Poängmotorn är orörd; Idags proteinmål i poängläge är också det befintliga målet.

| Räknesätt | Primärt mål | Sekundärt |
| --- | --- | --- |
| Poäng | Befintlig poängbudget | Veckopool och befintligt proteinmål |
| Kolhydrater | Strikt 20, måttlig 50 eller lätt 100 g/dag | Loggad energi jämfört med befintligt energimål, samt protein |
| Kalorier och makron | Befintligt energimål | Protein-, kolhydrat- och fettstaplar |

Befintlig proteinberäkning är 1,6 g/kg. För makrovisningen begränsas proteinandelen till 35 energiprocent. Balanserad använder det befintliga proteinmålet inom denna gräns; proteinprofilen siktar på minst 30 energiprocent eller det befintliga proteinmålet, med samma övre gräns. I kaloriläge avsätts 30 energiprocent till fett och resten till kolhydrater. I kolhydratläge är kolhydraterna fasta och fett utgör energiresten. Gram avrundas vid visning. Detta är Viktios fördelningsval för gränssnittet, inte nya individuella medicinska råd. Proteinprofilen används endast i kaloriläge.

Receptetiketten LCHF kräver högst 10 g kolhydrater per portion; Proteinrikt kräver minst 30 g protein. Saknade, negativa eller ogiltiga värden räknas inte som noll. Recept med omatchade ingredienser får inte dessa etiketter. ”Passar ditt upplägg” kräver i kolhydratläge högst en tredjedel av dagsgränsen per portion, och i proteinprofilen minst 30 g protein. Poäng och balanserat kaloriläge begränsar inte recepturvalet. Tredjedelsgränsen och receptetiketterna är produktregler från detta jobb, inte kliniska definitioner. Allergifiltrering ingår inte i dessa chips.

## Fasta och svenska källor

16:8 och 14:10 använder ett lokalt klockslag och ett ätfönster på åtta respektive tio timmar. Idag visar fönster, status och tid till nästa byte; andra datum visar ett planerat fönster utan en missvisande aktuell nedräkning. Tiderna följer lokal kalender även över midnatt och sommartidsbyte. De ändrar inte energimålet och hindrar aldrig matloggning.

5:2 har två valda veckodagar, med minst en dag emellan även över söndag/måndag. [Livsmedelsverket, Dieter](https://www.livsmedelsverket.se/matvanor-halsa--miljo/dieter-och-viktnedgang1/dieter), avsnittet ”Periodisk fasta, halvfasta”, beskriver två ej på varandra följande dagar och framhåller att näringssammansättningen behöver täcka behoven. Myndigheten anger inte könsspecifika kalorital där. Metoden anges inte ge bättre viktnedgång än ett jämnt fördelat energiunderskott.

Den traditionella svenska beskrivningen är cirka **500 kcal för kvinnor och 600 kcal för män** på lågenergidagarna. [Matdagboken, 5:2 – Nybörjarguide](https://www.matdagboken.se/information/kostrad/5-2-nyboerjarguide) anger dessa tal. Det är en kommersiell metodbeskrivning, inte en myndighetsrekommendation. Bara metoddefinitionen och referensvärdena används; sidans råd om att undvika måltider eller hantera hunger med vatten används inte i appen. För profilen ”Annat” eller okänt kön visas intervallet 500–600, utan antagande om individuell fysiologi.

**Avgränsning för 5:2:** befintliga energiberäkningar har ett golv på 1 500 kcal. Det golvet behålls. 5:2 visar därför valda dagar och metodens referens separat och sänker inte kcal-ringen eller poängbudgeten till 500/600. En komplett individuell lågenergiberäkning är inte införd. Ett eventuellt sådant undantag kräver ett uttryckligt produkt- och säkerhetsbeslut innan implementering.

För kolhydratnivåerna anger [Diet Doctor, FAQ om recept](https://www.dietdoctor.com/se/faq-recept) strikt under 20 g, måttlig 20–50 g och liberal 50–100 g per dag. Källan är en kommersiell lågkolhydrataktör, inte svenska myndigheters allmänna kostråd. Briefens exakta valbara dagsgränser **20/50/100 g** används; 20 g är alltså appens gränsvärde, medan källan skriver under 20. Appen använder loggat kolhydratvärde och drar inte bort fiber en gång till.

Samtliga tre webbkällor lästes 2026-12-17.

## Säkerhet och lagring

Befintligt skydd finns i `src/lib/safety.ts`, `src/components/safety/use-points-pause.ts` och profilens `points_paused`/födelsedatum. Graviditet, amning, typ 1-diabetes och ätstörning saknade egna fält. Migrationen lägger därför till `profiles.nutrition_safety` som ett nullable JSON-objekt med fyra booleska fält: `pregnant`, `breastfeeding`, `type1_diabetes`, `eating_disorder`.

NULL betyder inte genomgångna uppgifter, och blockerar fasta/strikt nivå. Användaren går igenom uppgifterna i uppläggsvyn eller det frivilliga onboardingsteget. Alla fyra behöver uttryckligen vara false, åldern minst 18 och `points_paused` false för att de restriktiva valen ska vara tillgängliga. Uppgifterna är självrapporterade. Spärren är briefens säkerhetsregel, inte en automatisk diagnosbedömning.

Spärren finns både i klienten och i databastriggern `enforce_diet_safety`. Ändrat födelsedatum, pausläge eller säkerhetsuppgifter återställer ett spärrat befintligt upplägg till ingen fasta/måttlig kolhydratnivå via `reset_unsafe_diet`. Historiken påverkas inte. Ägarpolicyerna för `profiles` och `user_goals` är kvar och funktionerna använder SECURITY INVOKER.

## Lokala notiser

Uppläggsvyn erbjuder på native en frivillig påminnelse för **nästa** start av ätfönstret. Den använder samma Capacitor Local Notifications-plugin och `remindersSupported` som befintliga påminnelser, med eget ID 2501. Nytt sparande av upplägg tar bort den gamla påminnelsen. Det är en engångsnotis, inte en ny återkommande notisserie. Behörighet efterfrågas bara när användaren valt påminnelsen. Webben visar den som ej tillgänglig.

Tidpunkten och ID-avgränsningen är enhetstestade. Faktisk schemaläggning, leverans, tidszonsbyte och OS-behörighetsdialog har inte verifierats på iOS/Android. Omedelbar rensning vid kontobyte/utloggning utanför uppläggsvyn kräver integration i appens gemensamma livscykel; de filerna ingår inte i tilldelningen. Ingen återkommande serie skapades av det skälet.

## Validering

Kört från worktree, med befintlig temporär PGlite-installation utanför worktree:

```sh
npm run typecheck
PGLITE_MODULE=/tmp/pglite-fas3/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test
node scripts/verify-data.mjs build
git diff --check
```

`verify-data.mjs test` kör `npm test -- --config <temporär konfiguration>` utan att filtrera tester. Byggkommandot kör Vite via `npm exec -- vite build` med motsvarande React/alias-konfiguration. Konfiguration och cache ligger i tempkatalog för att inte skriva genom `node_modules`-symlänken. Inga paket har installerats i worktree.

Resultat: **48 testfiler, 1 006 tester gröna**, typecheck grönt och Vite-bygge grönt. Vite varnar om stora befintliga paket, inklusive kartpaketet. Inga native-byggsteg, ingen `cap sync` och ingen driftsättning har körts.

De nya funktionstesterna täcker dagsgränser, oförändrad energi/poängbudget, högre proteinmål, okända mål, återstående/överskridna värden, säkerhetsflaggor, ålder/pausläge, öppning/stängning, midnatt, sommartidsdatum, 5:2-dagar inklusive veckoskifte, receptgränser och saknad näring. Komponenttester verifierar spärrade kort och ringens enheter/okända mål.

`src/lib/diet/migration.test.ts` kör två separata databaser: alla migrationer 0001–0008 i filordning, respektive alla 0001–0024 i filordning, följt av 0025 **två gånger**. Riktig `pg_trgm` används. Supabase-roller, `auth.users`, `auth.uid()` och storage-tabeller stubbas lokalt. Testerna verifierar standardvärden, tillåtna val, nekade värden, samtliga fyra säkerhetsflaggor, minderårig, pausläge, automatisk återställning, ogiltiga 5:2-dagar, bibehållen energi och RLS-isolering för två användare inklusive nekat införande åt annan användare.

Inte verifierat: samtidig drift på riktig PostgreSQL/Supabase, API-sparande mot riktig backend, fulla onboardingflödet, native-notiser eller faktisk rendering i mobilwebbläsare.

## Illustrationer och skärmbilder

Samtliga åtta WebP-illustrationer granskades visuellt i ett kontaktark. Bara lunchskålen hade ett kryssliknande motiv. Den röda cirkeln med vitt kryss ersattes i SVG-originalet av en grönsaksbit med en böjd ljus markering, och `lunch.webp` rasteriserades om till 512 × 512 med transparens (9 036 byte). Övriga motiv lämnades kvar. Referensbilden användes för principen kategorier/kort, inte genom kopiering.

**Begärda skärmbilder saknas.** CUA rapporterade `The browser access host is unavailable`. Försök med installerad Chrome och Chromium headless stoppades av sandboxen (`bootstrap_check_in … Permission denied (1100)`). Inga genererade mockupbilder har presenterats som skärmbilder. Därför finns inga nya bilder i `docs/design/v5/`.

Återstående visuell kontroll: 375 px i ljust/mörkt för `/app/upplagg`, Idag i måttligt kolhydratläge med 16:8, och `/app/recept` med kostfilter. Kontrollera även bekräftelsevyn, långa texter, tangentbordsfokus och onboarding. Spara verkliga skärmbilder som WebP i `docs/design/v5/` före visuell acceptans.

## Driftsättning och öppna frågor för Claude

1. Granska och kör `supabase/migrations/20261222300000_0025_kostupplagg.sql` efter befintliga migrationer. Ladda vid behov om PostgRESTs schemacache. Inga Edge Functions ändras.
2. Bygg/driftsätt webbappen efter migrationen. Äldre användare behåller Poäng; säkerhetsuppgifterna förblir obesvarade tills användaren fyller i dem.
3. Verifiera verkligt API-sparande/läsning och RLS med testkonton i avsedd testmiljö. Inga konton skapades här.
4. Ta mobilskärmbilderna och testa native-notisen. För vidare notislivscykel behövs ändringar i exempelvis `src/components/food/meal-reminder-listener.ts` eller motsvarande gemensamt monterad komponent; dessa filer har inte ändrats.
5. Besluta om 5:2 även fortsättningsvis ska vara kalender/status med metodreferens, eller om individuella lågenergimål ska införas med en separat granskad säkerhetspolicy. Nuvarande energigolv är kvar.

Ändrade befintliga filer: `src/App.tsx` (endast ny route/import), `src/pages/app.tsx`, `src/components/points-ring.tsx`, `src/components/meal-timeline.tsx`, `src/pages/app-recept.tsx`, `src/pages/onboarding.tsx`, `src/pages/app-profil.tsx` (endast länk/import), `public/illustrations/lunch.svg`, `public/illustrations/lunch.webp`.

Nya filer: `src/pages/app-upplagg.tsx`, `src/components/diet/{diet-picker.tsx,fasting-row.tsx,use-diet.ts,diet-ui.test.tsx}`, `src/lib/diet/{index.ts,reminders.ts,diet.test.ts,migration.test.ts}`, migration 0025 och detta dokument. Inga andra jobbs filer, `.env`, `package.json`, `node_modules` eller native-filer har ändrats. Ingen commit eller push har gjorts.
