# Väckningsuppdrag

I larminställningarna går det att välja foto, streckkod, matte, skakningar eller inget uppdrag. Fotouppdrag registreras med ett namn och tre foton av samma motiv. Sidan visar en sparad miniatyr och kan provköra uppdraget utan larm. Streckkodsuppdrag registreras genom en skanning och ett namn. Matte har tre nivåer och ett till fem tal. Skakuppdrag har fem till trettio skakningar i steg om fem.

Vid larm visas uppdraget i en helskärmsdialog. Mattetalen byts vid ett felaktigt svar och antalet redan lösta tal behålls. Telefonens rörelsedata räknas vid en topp från 12 m/s². Nästa topp kräver en återgång under 5 m/s² och minst 260 ms från föregående räknade topp. När bara acceleration inklusive gravitation finns används ett lågpassfilter för att uppskatta och ta bort gravitationen.

Foto och streckkod erbjuder två svårare mattetal efter tre fel. Valet blir också tillgängligt vid fel på kamera, referens, modell eller rörelsesensor, och efter 25 sekunder i ett hårdvaruberoende uppdrag. Larmet får samma färdigsignal när reservuppdraget är löst. Provkörningen skickar signalen till inställningsvyn.

## Bildmatchning på enheten

Livekameran begär bakre kamera med `getUserMedia`. Telefonens kameraväljare fungerar som reserv via filfältet med `capture="environment"`. Båda vägar beskär mitten till en kvadrat på 384 × 384 pixlar. MediaPipe Image Embedder använder den lokala MobileNet V3 Small-modellen. Högsta cosinuslikheten mot de tre sparade referenserna måste vara **över 0,80**. Värden från 0,68 till och med 0,80 ger återkopplingen ”Nästan, gå närmare och försök igen”.

IndexedDB lagrar referens-ID, tre numeriska inbäddningar och en JPEG-miniatyr på 112 × 112. De fullstora fotona används under bildbehandlingen. Larmkontraktet innehåller referens-ID och motivnamn. Streckkodsuppdragets kontrakt innehåller den skannade koden och varans namn. Bildmatchningen anropar inga tjänster och webbläsaren hämtar modellfilerna från samma ursprung som appen. En fotoreferens måste finnas på den enhet som spelar larmet.

## Kalibrering

Jag valde åtta fotograferade föremål ur Amsterdam Library of Object Images (ALOI), id 36, 47, 73, 125, 239, 259, 262 och 290. För varje id använde jag paketet `tars/png2/<id>.tar`, med `r0`, `r10` och `r350` som registreringsbilder. Testfoton av samma objekt togs från separata exponeringar i materialet. De har andra ljusriktningar eller färgtemperaturer, eller andra rotationsvinklar. Jag körde samma kvadratbeskärning, MediaPipe 1.4.0, TFLite-modell och cosinusfunktion som i appen i Chromium. [ALOI:s data och metod](https://aloi.science.uva.nl/aloi/description.html) · [Paket per objekt](https://aloi.science.uva.nl/www-images/object.html?object=239)

| Jämförelse per registrerat objekt | Antal totalt | Över 0,80 |
| --- | ---: | ---: |
| Första omgången, samma objekt med annan belysning eller vinkel (`l1c1, l1c3, l4c2, l6c3, l8c1, i110, i160, i230, r15, r345`) | 80 | 58 |
| Andra omgången, samma objekt med annan belysning eller vinkel (`l3c1, l5c2, l7c1, i140, i180, i250, r20, r340`) | 64 | 53 |
| Vägg, två foton jämförda mot varje registrerat objekt | 16 | 0 |
| Golv, två foton jämförda mot varje registrerat objekt | 16 | 0 |
| De sju andra föremålen per objekt, från `r0` i första och `r15` i andra omgången | 112 | 0 |

Väggbilderna nådde högst 0,104 och golvbilderna högst 0,135. En snarlik dekorerad kopp nådde 0,7994 i andra omgången och hade godkänts vid 0,77. Vid 0,80 försvann den felträffen i mätningen och en ytterligare positiv bild föll bort. Jag valde 0,80 för att hålla nere träffar på andra föremål. Tekoppen (239) fick 0,901 med ändrat ljus i `i110`, som också användes som videokälla i kameratestet. `l5c2` för samma kopp fick 0,719 och hamnade i intervallet för en ny bild. [Vägg 1](https://commons.wikimedia.org/wiki/File:White_wall.jpg) · [Vägg 2](https://commons.wikimedia.org/wiki/File:White_wall_texture.jpg) · [Golv 1](https://commons.wikimedia.org/wiki/File:Blind_floor_tiles.jpg) · [Golv 2](https://commons.wikimedia.org/wiki/File:White_floor_tiles_(Simple_patten).jpg)

Båda mätomgångarna ingick i tröskelvalet. Underlaget består av små objekt i studiomiljö och vägg- och golvfoton från andra miljöer. 33 av 144 positiva jämförelser föll under gränsen. För användning i badrum och kök behöver liknande föremål och bakgrunder provas i morgonljus på riktiga telefoner. Användaren kan provköra sin referens och vid behov byta bilder eller välja ett annat uppdrag.

## Integration och drift

- Larmjobbet monterar `MissionRunner` en gång per ringtillfälle och stoppar ljud och vibration i `onComplete`. Uppdragsvyn tar över fokus och täcker ringskärmen. Om snooze ska vara tillgängligt samtidigt behöver larmjobbet och Claude samordna hur kontrollen exponeras i helskärmsdialogen.
- Modell och WASM initieras när fotoregistreringen, fotoprovkörningen eller fotolarmet öppnas. I fotolarmet startar förvärmningen direkt, parallellt med läsning av referens och kameraöppning. För att få modellen varm redan vid första ringsignalen kan larmjobbet anropa exporten `preparePhotoMission()` inför monteringen av fotolarmet och hantera ett eventuellt laddningsfel utan att fördröja larmet.
- Publicera `public/models/` och `public/mediapipe/` tillsammans med webbbygget. Behåll modell och WASM som lokala tillgångar i Capacitor-bygget. MediaPipe 1.4.0:s vanliga WASM-variant används. Den är 46 byte mindre för loader och binär tillsammans än den installerade ES-modulvarianten. Chromiumtestet verifierade varianten med WebGL och CPU-delegaten för inferensen.
- Kameraåtkomst är deklarerad på båda plattformarna i arbetskopian. Uppdatera iOS-texten för kamerabehörigheten så att även väckningsfoton omfattas. Kontrollera tillstånd för kamera och rörelse, hårdvarans skaktröskel, larm från låst skärm samt WebView med lokala tillgångar i flygplansläge på riktiga iOS- och Android-telefoner. [Capacitor Motion v7](https://capacitorjs.com/docs/v7/apis/motion)
- I Chromium bröts nätet efter att fotomodellen hade laddats. Webbläsarens kalla offline-start beror på appens distribution och cache. Testet laddade appskalet från lokal Vite före frånkopplingen.
- Förvaltningen av fotoreferenser följer enhetens IndexedDB. Om en sparad referens behöver rensas vid byte, larmborttagning eller kontobyte krävs en samordnad livscykel med inställningarnas sparning och larmens referenser.

## Verifiering

Chromium på 375 × 812 px körde ett separat produktionsbyggt komponentprov. Testet sparade tre foton, läste tillbaka referensen efter omladdning och provade filfältet med vägg- och golvfoton. Med Chromium-kameran matad av en Y4M-fil godkändes samma tekopp i annan belysning efter att nätet kopplats från. Dubbeltrycket gav en färdigsignal och kamerans spår avslutades. En separat Y4M-fil användes för att registrera, godkänna och neka streckkoder. Ett felaktigt mattesvar gav ett nytt uttryck och simulerade rörelsehändelser fyllde skakmätaren.

[Inställningar](../design/v6/uppdrag-installningar.webp) · [Foto](../design/v6/uppdrag-foto.webp) · [Reservmatte](../design/v6/uppdrag-matte.webp) · [Skakningar](../design/v6/uppdrag-skaka.webp)

Startsidan hade identiska JS- och CSS-filer före och efter ändringen, 509 358 respektive 75 227 byte. Komponentbygget placerade bildinbäddaren i en separat dynamisk JS-fil. Webbläsarprovet registrerade hämtningar av modellen och WASM först när fotouppdraget öppnades.

Typecheck, Vitest och Vite-bygget gick igenom med temporär Vite-cache. Vitest körde 1 052 tester med PGlite aktiverat, inklusive 13 nya tester för likhet, matte, skakdetektering och lokallagring. Lagringstesterna använde ett fake IndexedDB, och Chromium använde riktigt IndexedDB. PGlite körde även samtliga befintliga migrationer 0001–0029 i ordning med pg_trgm och stubbar för Supabase-roller, auth och Storage. Jobbet tillför inga migrationer.
