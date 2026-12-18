# Viktio inför App Store och Google Play

## Före den första testversionen

- [ ] Claude kör migration 0027 efter övriga migrationer och publicerar den publika integritetspolicyn på `https://viktio.vibogruppen.se/integritet`. Oscar bekräftar driftplats, säkerhetskopior, gallring, personuppgiftsansvarig och kontaktuppgifter. README beskriver den egna servern, och den befintliga policyn anger Sverige.
- [x] `ios/App/App/PrivacyInfo.xcprivacy` och larmljuden (`daggry.wav`, `klang.wav`, `morgonglimt.wav`, `tyst.wav`) ligger i Xcode-målet **App**, under **Copy Bundle Resources**. `ITSAppUsesNonExemptEncryption` är satt till `false` eftersom appen bara använder standardkryptering (HTTPS). Kontrollera den arkiverade appens samlade integritetsrapport. Källfilen täcker datatyperna som identifierats i Viktios egen kod. Required Reason API-listan är tom för appkoden. Kontrollera de länkade SDK:ernas egna manifest och deras API-användning i arkivet. [Apple om integritetsmanifest](https://developer.apple.com/documentation/BundleResources/describing-data-use-in-privacy-manifests)
- [ ] Koppla Health Connects befintliga manifest-intents till en aktivitet som visar samma integritetspolicy som Google Play, utan inloggning. Nu pekar de på `MainActivity`, som saknar sådan hantering. Implementera visning för både kallstart och när appen redan är öppen. Prova på Android 13 och Android 14 eller senare. [Android om behörighetsmotivering](https://developer.android.com/health-and-fitness/health-connect/get-started#show-your-apps-privacy-policy-dialog)
- [ ] Uppdatera Android Gradle Plugin från 8.7.2 i `android/build.gradle` till en version som stöder API 36. Googles tabell anger minst 8.9.1 och projektets Gradle-wrapper är 8.11.1. Installera SDK 36. Kontrollera även stöd för 16 kB minnessidor om releasen innehåller inbyggda bibliotek, till exempel via skannern. [Androids verktygstabell](https://developer.android.com/build/releases/about-agp) · [Google Plays mål-API](https://developer.android.com/google/play/requirements/target-sdk) · [16 kB minnessidor](https://developer.android.com/guide/practices/page-sizes)
- [ ] Kontrollera att skärmen fungerar med helt och delvis beviljad åtkomst, nekad åtkomst och återkallad behörighet. Prova med telefon och klocka samtidigt, med ett utepass över midnatt och med två Viktio-konton på samma telefon. Kontrollera att utepassets rutt sparas när skärmen låses och att dataexport och kontoradering inkluderar importerade uppgifter.
- [ ] Kontrollera de signerade apparna på riktiga enheter. Pluginet finns redan i Androids Gradle-uppsättning och i iOS-projektets Swift-paket. Manuella ändringar av manifest, entitlement och projektfil kräver ingen resynkning av pluginet. När webbkoden är färdig behöver releasen få de nya webbassetsen via `npx cap copy` efter webbbygget eller via ordinarie releaseflöde.

## iOS och TestFlight

1. **Oscar** registrerar den juridiska utgivaren i Apple Developer Program, verifierar identiteten och betalar medlemsavgiften. Apple anger 99 USD per medlemsår eller lokalt pris. Organisationsregistrering kan kräva D‑U‑N‑S och behörighet att ingå avtal. [Apple Developer Program](https://developer.apple.com/help/account/membership/program-enrollment/)
2. **Oscar** aktiverar HealthKit för app-ID `se.vibogruppen.viktio`, väljer rätt team under **Signing & Capabilities** och kontrollerar att distributionsprofilen innehåller HealthKit. Projektet anger version `1.0` och byggnummer `1`. Höj byggnumret för varje ny uppladdning. Använd minst det Xcode och SDK som Apple kräver på uppladdningsdagen. [Apple om SDK-krav](https://developer.apple.com/support/upcoming-requirements/)
3. **Oscar** skapar posten i App Store Connect med svenska som primärt språk. Arkivera releasen i Xcode, validera och ladda upp. Besvara export- och krypteringsfrågorna utifrån den faktiska releasen. I **TestFlight**, lägg bygget i en intern grupp och bjud in testare. Gå igenom betagranskningen innan extern testning. [TestFlight](https://developer.apple.com/testflight/)
4. **Oscar** fyller i **App Privacy** för data som samlas in, bland annat hälso- och träningsdata, kontouppgifter och exakt plats för sparade utepass. Ange vad som kopplas till kontot och varför. Stäm av svaren mot hela releasen inklusive SDK:er, integritetsmanifestet och datalagringen. Lägg in integritetspolicyns och supportens publika adresser. [App Store Connect om App Privacy](https://developer.apple.com/app-store/app-privacy-details/)
5. **Oscar** fyller i åldersklassning, kontaktuppgifter och eventuell näringsidkarstatus för EU. Ge granskaren ett fungerande granskningskonto och beskriv vägen **Profil → Apple Hälsa / Health Connect** samt användningen av plats och ljud under utepass. Ladda upp skärmbilder, välj det verifierade bygget och skicka till granskning. [Apple App Review](https://developer.apple.com/app-store/review/guidelines/)

## Android och Google Play

1. **Oscar** registrerar rätt juridisk utgivare i Play Console, verifierar identitet eller organisation och betalar registreringsavgiften. Google anger 25 USD som engångsavgift. [Starta ett Play Console-konto](https://support.google.com/googleplay/android-developer/answer/6112435)
2. **Oscar** skapar Viktio med svenska butikstexter, hanterar uppladdningsnyckeln och aktiverar **Play App Signing**. Bygg och signera ett AAB för `se.vibogruppen.viktio`. Projektet anger `versionName "1.0"` och `versionCode 1`. Höj `versionCode` vid nästa uppladdning. Kontrollera manifestet efter sammanslagning. [Play App Signing](https://developer.android.com/studio/publish/app-signing#app-signing-google-play)
3. **Oscar** laddar upp AAB till intern testning och provar installation från Play på riktiga enheter. För ett personligt konto skapat efter 13 november 2023 ska den slutna testen ha minst 12 deltagare som är anslutna i minst 14 dagar i följd innan ansökan om produktionsåtkomst. [Googles testkrav](https://support.google.com/googleplay/android-developer/answer/14151465)
4. **Oscar** fyller i **Appinnehåll → Hälsodeklaration** och motiverar läsbehörigheterna för steg, vikt och aktiv energi med funktionerna som använder dem. Fyll i **Datasäkerhet** för hela releasen, däribland hälsodata, aktivitet, konto, exakt plats, kryptering under överföring och radering. Ange integritetspolicyns adress och en fungerande publik väg för begäran om kontoradering. Fyll i åtkomstinstruktioner och tillhandahåll granskningskonto. [Hälsodeklarationen](https://support.google.com/googleplay/android-developer/answer/14738291) · [Datasäkerhet](https://support.google.com/googleplay/android-developer/answer/10787469) · [Kontoradering](https://support.google.com/googleplay/android-developer/answer/13327111)
5. **Oscar** fyller i åldersklassning, målgrupp och övrigt appinnehåll. Ladda upp butiksbilderna, åtgärda eventuella fynd i förlanseringsrapporten och skicka till granskning för produktion.

## Svenska butikstexter

| Fält | Förslag |
| --- | --- |
| Namn | Viktio |
| Undertitel i App Store | Mat, rörelse och vanor |
| Kort beskrivning i Google Play | Logga mat, följ dina vanor och spara dina träningspass. |
| Beskrivning | Viktio samlar matdagbok, träning och vanor på ett ställe. Logga måltider med Viktios poängsystem, spara recept och följ din vikt över tid. Starta ett träningspass eller spara en promenad, löprunda eller cykeltur. På kompatibla enheter kan du välja att hämta steg, vikt och aktiv energi från Apple Hälsa eller Health Connect. |
| Sökord i App Store | matdagbok,poäng,träning,vikt,vanor,recept,promenad,steg,hälsa |
| Vad som är nytt | Välj vilka uppgifter du vill hämta från Apple Hälsa eller Health Connect. Steg, vikt och aktiv energi kan nu hanteras var för sig. |

## Skärmbilder

Använd samma innehållsordning per enhetsstorlek. Börja med Idag, matdagboken, Utveckling, passläge, ett sparat utepass och sist Profil med hälsoreglagen. Fotografera med ett testkonto vars uppgifter får visas offentligt.

| Plattform | Storlek och format |
| --- | --- |
| App Store, iPhone | Förbered 1320 × 2868 px i stående format för 6,9-tumsformatet och använd en accepterad iPhone-storlek med Dynamic Island. Minst en bild, upp till tio. |
| App Store, iPad | Projektet stöder iPad. Förbered 2064 × 2752 px eller 2048 × 2732 px för 13-tum i stående format. Minst en bild, upp till tio. |
| Google Play, telefon | Förbered 2–8 bilder, exempelvis 1080 × 1920 px, i PNG eller JPEG. |
| Google Play, stora skärmar | Förbered egna skärmbilder för 7-tums och 10-tums surfplattor samt vikbar enhet om den optimerade vyn marknadsförs. Kontrollera proportioner och vilka uppsättningar som gäller i Play Console. |
| Google Play, butiksgrafik | Lägg till den befintliga ikonen i 512 × 512 px och en funktionsbild i 1024 × 500 px. |

[Apples skärmbildsformat](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [Googles butiksbilder och grafik](https://support.google.com/googleplay/android-developer/answer/9866151)

## Granskningsrisker

- Beskriv Viktio som stöd för vardagsvanor. Undvik diagnoser, behandlingspåståenden, garanterad viktnedgång och före/efter-bilder som antyder ett visst resultat. Kontrollera även coachtexter och åldersklassningen. [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Plays hälsoregler](https://support.google.com/googleplay/android-developer/answer/14738291)
- Begär endast valda och nödvändiga hälsobehörigheter. Verifiera att grundfunktionerna går att använda när hälsodelning är avstängd, att importerade uppgifter hanteras enligt policyn och att appen inte sparar personlig hälsodata i iCloud. Hälsodata får aldrig användas för reklam eller säljas. [Apples regler för hälsoappar](https://developer.apple.com/health-fitness/) · [Googles regler för känsliga behörigheter](https://support.google.com/googleplay/android-developer/answer/16558241)
- Visa ändamålet för plats och ljud i själva utepasset. Testa start, paus och avslut med låst skärm och dokumentera det i granskningsinstruktionerna. [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
