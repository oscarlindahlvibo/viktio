# Nattläge och sömnhistorik

## Omfattning

`/app/somn/natt` mäter telefonens rörelse i förgrunden. Skärmen hålls tänd med KeepAwake och visas nästan svart. Nästa larm hämtas från det delade larmkontraktet. Egen väckning kan ha 0, 10, 20 eller 30 minuters smart fönster. Utan väckning mäts natten tills användaren avslutar.

Rörelse aggregeras som RMS i 30-sekundersfönster, högst cirka 10 inkommande värden per sekund. Webben använder DeviceMotionEvent, native använder Capacitor Motion (som i version 7 bygger på webbens rörelse-API). iOS-behörighet begärs från startknappen. Uteblivna eller försenade rörelsevärden ger lucka, inte djupsömn. Placering, madrass, partner och sensorns egenskaper kan påverka resultatet; gränsvärdena är heuristiska och inte kliniskt validerade.

Frivillig mikrofon är av från början och mäter RMS fyra gånger per sekund via Web Audio, utan MediaRecorder, inspelningsfil eller ljudöverföring. Bara en genomsnittlig nivå per mätfönster samt antal ljudtoppar sparas. Toppar trösklas och separeras med minst två sekunder. De kan komma från snarkning, prat eller andra ljud; appen kan inte säkert identifiera ljudkällan. Mikrofonen stoppas vid paus och avslut. Råa ljudbuffertar lämnar aldrig analysen i minnet.

Faserna är vaken, lätt sömn och djup sömn. Stillhet måste ha varat två minuter före djupsömn; övergång från vaken till lätt sömn jämnas ut. Kontinuerliga faser lagras i `stages` som spann med `at`, `duration`, `phase` och `windows`. Varje fönster innehåller `[durationMs, activityRmsOrNull, soundRmsOrNull, peakCount]`. Inga råa rörelsevärden sparas. `sound_events` innehåller fönstrets tid, genomsnittsnivå och antal toppar. Det är ingen exakt lokalisering av enskilda ljud.

Sömnkvalitet: upp till 60 för sömntid/480 minuter, upp till 40 för sömntid/tid i säng, minus 2 per uppvaknande (högst 20 avdrag), begränsat till 0–100. Vid mindre än 80 % mättid eller kortare än 20 minuter visas inget kvalitetsvärde. Åtta timmar är en referens i sammanfattningen, inget personligt råd. Luckor räknas inte som sömn; insomning och uppvaknanden kan vara ofullständiga. Samband kräver fem olika vakningsdagar med och fem utan respektive tagg inom vald period och beskrivs utan orsakspåståenden.

## Avbrott och lagring

En användaravgränsad lokal kontrollpunkt skrivs vid start, varje stängt mätfönster, paus och avslut. Samma ID används vid serversparande för att undvika dubbla nätter. Serverskrivningar köas för att en äldre kontrollpunkt inte ska skriva över avslutet. Vid nätfel finns kontrollpunkten kvar med återförsök i sammanfattningen. Morgonkänsla och taggar skrivs separat och skrivs inte över av en kontrollpunkt.

`visibilitychange`, `pagehide` och Capacitor `appStateChange` pausar mätningen, stänger mikrofon/rörelselyssnare och släpper KeepAwake. Återstart måste väljas av användaren; mellanrummet blir en lucka. Efter krasch eller tvångsstängning kan upp till ett ofärdigt 30-sekundersfönster saknas. Ingen kod kan garantera nätverkssparande efter att operativsystemet redan dödat processen. Den senaste lokala kontrollpunkten kan återställas och avslutas med lucka fram till återkomsten. Ingen ny natt kan startas över en avslutad men ännu osparad lokal natt.

`0030` skapar `sleep_sessions` med ägar-RLS och kaskadradering med kontot. Avslutade nätter med något mätunderlag fyller vakningsdagens `daily_checkins.sleep_hours` via trigger om fältet är NULL eller raden saknas. Manuella värden, inklusive noll, och tidigare automatiska värden bevaras. En oavslutad kontrollpunkt påverkar inte incheckningen. Övriga incheckningsfält bevaras. `wake_date` skickas som lokalt datum så att databasens tidszon inte flyttar natten. Senare ändringar i en redan importerad natt räknar inte om ett befintligt sömnfält.

## Låst skärm på iOS och Android

Den här implementationen stöder mätning med appen öppen och skärmen tänd. KeepAwake förhindrar automatisk släckning men kan inte hindra användaren från att låsa telefonen eller OS från att avbryta processen. Rörelse, Web Audio och JavaScript-timer garanteras inte när en WKWebView/Android WebView är i bakgrunden eller skärmen låst. Android 9+ begränsar kontinuerliga sensorer i bakgrunden. Den här funktionen använder ingen foreground service och lägger inte till någon sådan behörighet. Mikrofonbehörigheten RECORD_AUDIO och KeepAwake-behörigheten WAKE_LOCK finns i manifestet; hög samplingsfrekvens och fysisk aktivitetsbehörighet behövs inte för denna rörelselyssnare.

Smart väckning sker via `ringNow(alarm, 'smart')` efter tre sammanhängande minuter lätt sömn/vakenhet inom fönstret. Vid utsatt tid anropas `ringNow(alarm, 'scheduled')`. Nästa befintliga larms schemaläggning ägs av larmjobbet. Egen väckning får dessutom en lokal reservnotis med ID **630030** i native. Reservnotisen tas bort när `ringNow` lyckas eller natten avslutas. Vid paus lämnas den kvar. En lokal notis är inte ett garanterat, kontinuerligt väckarljud: ljudläge, notisbehörighet, exakta larm, energisparande och operativsystem kan påverka tid och ljud. Webben har bara larmet medan sidan är aktiv. Efter processdöd återställs mätdata men ingen smart väckning; befintlig schemaläggning får hantera utsatt tid.

**Integrationsberoende:** `src/lib/alarm/ring.ts` är fortfarande en tom platshållare i denna arbetskopia. Ingen faktisk ringskärm, uppgift, ljud eller vibration kan verifieras innan v6-k3 är integrerat. Larmkontraktet och larmkoden har inte ändrats. Samordna även reservnotisens ID och avbokning när ett befintligt larm väcks tidigt, så att inte dess ursprungliga notis ringer igen.

## App Store och batteri

Apple kräver att bakgrundstjänster används för sitt avsedda ändamål (2.5.4) och uttryckligt samtycke samt tydlig indikation vid registrering av användaraktivitet (2.5.14). Tyst bakgrundsljud för att hålla JavaScript igång är ingen rekommenderad lösning. Verklig bakgrundsinspelning kan ha ett legitimt ljudändamål, men kräver rätt native-ljudsession, behörigheter, synlig indikation och granskning; att deklarera `audio` i Info.plist garanterar varken bakgrundsmätning eller App Store-godkännande. Nattläget startar inget bakgrundsljud eller bakgrundsinspelning. Befintliga UIBackgroundModes i projektet har lämnats orörda enligt filägandet. Claude behöver separat granska att varje deklarerat läge har ett faktiskt avsett användningsområde.

Rekommendation: släpp förgrundsmätning med tydliga begränsningar och separat vanligt larm. Ladda telefonen på madrassen nära kudden men täck den inte med textilier. Släckt grafik minskar skärmens ljus och kan minska OLED-förbrukning, men appen sänker inte systemets ljusstyrka. En tänd skärm, sensorer och särskilt mikrofonen förbrukar batteri. Ingen nattlig batteriprocent eller temperatur har mätts här. Utred riktig native-sömnhantering separat innan löften om låst skärm ges.

Källor, kontrollerade 2026-12-18:

- [Apple App Review Guidelines, 2.5.4 och 2.5.14](https://developer.apple.com/app-store/review/guidelines/)
- [Android Sensors Overview, bakgrundsbegränsningar](https://developer.android.com/develop/sensors-and-location/sensors/sensors_overview)
- [Capacitor Motion, iOS-behörigheter och webbimplementation](https://capacitorjs.com/docs/apis/motion)

## Verifiering och driftsättning

Kör `npm run typecheck`, `PGLITE_MODULE=/tmp/pglite-viktio-halsa/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test` och `node scripts/verify-data.mjs build`. Test- och byggskriptet kör npm test respektive Vite med cache/konfigurationsbundle i tempkatalog, eftersom node_modules är en delad symlänk som inte får ändras. Paketet PGlite fanns redan installerat i den externa tempkatalogen.

0030 testas två gånger efter både 0001–0008 och samtliga 0001–0029 i ordning. PGlite använder riktig Postgres/pg_trgm och stubbar för Supabase-roller, auth.users, auth.uid samt Storage-tabeller/foldername som tidigare migreringar behöver. Tester kontrollerar RLS för läsning/skrivning/ändring/radering mellan två användare, nekat anonymt tillträde, numeriska begränsningar, en oavslutad natts uteblivna incheckning, en avslutad natts import, bevarande av manuellt värde/noll och andra fält samt ifyllnad av ett befintligt NULL-fält.

Rena beräkningar testas för RMS, saknade värden, utjämning, faser, sömntid, insomning, effektivitet, uppvaknanden, kvalitet, midnattssnitt, smart fönster och taggunderlag. Livscykeltester använder simulerad klocka/sensorer och kontrollerar paus, återstartslucka, resursstädning, ljudnivå/toppar, smart väckning en gång, utsatt tid, notisbehörighet och lokalt bevarande vid serverfel. `src/lib/sleep/__fixtures__/night.json` är en uttryckligen syntetisk testnatt och importeras bara av test.

**Ej visuellt verifierat:** planerad Chromium-kontroll på 375 px i ljust/mörkt läge med denna testfil kunde inte genomföras. Playwrights Chromium nekades start av macOS-sandboxen (`bootstrap_check_in … Permission denied (1100)`). Alternativa CUA rapporterade `The browser access host is unavailable`. Inga skärmbilder har fabricerats eller lagts i `docs/design/v6/`. Tillfällig webbläsarstub har inte lagts i produktionskoden och testsidan/servern har stängts efter försöket. Claude behöver köra mobilkontrollen, testa knappar, nattstart, paus/återställning och sammanfattning samt spara WebP-bilder i den tilldelade katalogen.

Claude ska granska och köra `20261224100000_0030_somn.sql`, integrera v6-k3 före larmprov, uppdatera integritetsinformationen vid publicering och bygga/signera apparna i ordinarie flöde. Detta jobb har inte kört cap sync, migrerat en server, skrivit till riktig databas eller installerat något i worktree.

Kvar på riktig iPhone och Android: iOS rörelsedialog, mikrofonens runtime-dialog/indikator, sensordata genom hela natten, faktisk keep-awake/temperatur/batteriförbrukning, ljud- och vibrationsegenskaper, notiser vid låsning/tvångsstängning, tidszon/DST under en natt och återställning efter OS-avbrott. Heuristikens överensstämmelse med verklig sömn är inte validerad och ska aldrig beskrivas som medicinskt tillförlitlig.

## Slutligt kontrollresultat

- `npm run typecheck`: godkänd.
- `PGLITE_MODULE=/tmp/pglite-viktio-halsa/node_modules/@electric-sql/pglite/dist/index.js node scripts/verify-data.mjs test`: 61 testfiler, 1 062 tester godkända, inga överhoppade tester i denna körning. Skriptet anropar `npm test` med temporär konfiguration.
- `node scripts/verify-data.mjs build`: Vite 6.4.5 bygger klart. Bygget varnar för stora chunkar; ingen ändring av generell bundling ingår.
- `git diff --check`: godkänd.
- Ingen commit, push, cap sync eller skrivning mot verklig databas/server har utförts.

Ändrade befintliga filer:

- `src/App.tsx`: enbart två lazy-importer och två sömnroutes.
- `src/pages/app-livsstil.tsx`, `src/pages/app.tsx`: varsin ingång till sömn.
- `src/lib/privacy.ts`: sleep_sessions i dataexporten.
- `src/pages/integritet.tsx`: nytt sömnstycke.
- `ios/App/App/Info.plist`: svenska motion- och mikrofontexter.
- `android/app/src/main/AndroidManifest.xml`: RECORD_AUDIO och WAKE_LOCK.

Nya filer:

- `src/pages/app-somn.tsx`, `src/pages/app-somn-natt.tsx`.
- `src/components/sleep/night-chart.tsx`.
- `src/lib/sleep/model.ts`, `sensors.ts`, `storage.ts`, `recorder.ts`.
- `src/lib/sleep/model.test.ts`, `storage.test.ts`, `recorder.test.ts`, `migration.test.ts`.
- `src/lib/sleep/__fixtures__/night.json` (syntetisk testdata, ingen produktionsimport).
- `supabase/migrations/20261224100000_0030_somn.sql`.
- `docs/somn/natt.md`.

Öppna integrationsfrågor: den riktiga larmimplementationen och dess avbokning av originalnotis vid smart väckning måste granskas efter v6-k3. Källan `manual` stöds av tabellen; befintlig manuell incheckning fortsätter använda daily_checkins och har inte ändrats eller bakfyllts. Funktionens fysiska mätförmåga, batteriförbrukning, verkliga notisbeteende och visuella mobilgranskning återstår enligt ovan.
