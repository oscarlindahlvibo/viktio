# Apple Hälsa och Health Connect i Viktio

Kopplingen är bra som frivilligt tillval. Den som redan använder en klocka, våg eller hälsoapp kan se steg och vikt i Viktio med mindre manuell registrering. Användaren behöver ge tillgång till känsliga uppgifter och kan få annorlunda totalsiffror än i hälsotjänsten. En mätning kan saknas, ha fel tid eller förekomma hos flera källor. Aktiv energi är ofta uppskattad och påverkar inte Viktios matbudget.

För Viktio kan en samlad historik göra appen användbar även för den som loggar träningen någon annanstans. Kostnaden är arbete med behörigheter, skydd och radering av hälsodata, stöd för olika enheter och löpande butikskrav. Registrering direkt i Viktio ska fungera oberoende av kopplingen.

## Installerat gränssnitt

Kontrollerat mot `dist/esm/definitions.d.ts` och Swift- respektive Kotlin-koden i det installerade `@capgo/capacitor-health` 7.2.15.

| Uppgift | iOS | Android | Viktios användning |
| --- | --- | --- | --- |
| Steg | Läsa och skriva antal steg via HealthKit | Läsa och skriva `StepsRecord` | Läser till dagliga totaler och uppskattad stegenergi |
| Vikt | Läsa och skriva kroppsmassa i kg | Läsa och skriva `WeightRecord` i kg | Läser till vikthistoriken. Skrivhjälpare finns för kommande integration |
| Aktiv energi | Läsa och skriva `activeEnergyBurned` i kcal | Läsa och skriva `ActiveCaloriesBurnedRecord` i kcal | Läser till dagsrader med källan `health_energy` |
| Sömn | Saknar kategori och anrop | Saknar kategori och anrop | Befintlig manuell sömn är tillgänglig för veckovyn |
| Träningspass | Saknar läsning och skrivning av `HKWorkout` | Saknar läsning och skrivning av `ExerciseSessionRecord` | Reglagen visar begränsningen. Inga pass importeras eller exporteras |

Pluginet kan även läsa och skriva distans och puls. Viktio begär enbart behörigheter för funktionerna appen använder. På iOS kan appen inte avgöra om användaren nekade läsning. Båda bryggorna anger paket eller bundle-id för lästa mätningar. API:t saknar ett gemensamt stabilt mät-ID och en aggregering som följer operativsystemets källprioritering. Androids skrivväg ignorerar den extra metadata som JavaScript skickar.

Importen hoppar över Viktios egna mätningar och mätningar med okänd källa. Uppskattningarna använder den högsta takten under överlappande intervall och fördelar mätningar jämnt över varje intervall. Den behåller den fulla stegtotalen i incheckningen, men använder endast steg utanför sparade pass och intervall med importerad aktiv energi för att uppskatta stegenergi. Pass som sparas efter en import rensar berörda dagsuppskattningar tills nästa synkronisering.

För fullt stöd är [Flomentums capacitor-health-extended](https://github.com/Flomentum-Solutions/capacitor-health-extended) en kandidat. Projektet dokumenterar läsning av sömn och träningspass samt `saveWorkout` för båda plattformarna. Kontrollera Capacitor 7-kompatibilitet för en konkret version, hantering av sömnstadier, ursprungs-ID, tidsgränser, upprepade skrivningar och butikskraven på riktiga enheter. Nyare [Capgo](https://capgo.app/docs/plugins/health/) är också en kandidat för läsning av sömn och pass. Dokumentera och verifiera hur den kompletta exportvägen ska fungera före ett byte.

## Integrationspunkter

- **Framsteg:** Anropa `readSleepForWeek(userId, weekStart)` i `src/lib/health/sleep.ts` med veckans start som `YYYY-MM-DD`. Funktionen returnerar `{ date, sleepHours }[]` från `daily_checkins.sleep_hours`, sorterat efter datum. Dagar utan uppgift utelämnas.
- **Viktexport:** I `src/pages/app-utveckling.tsx`, skapa `const loggedAt = new Date().toISOString()` i `handleAddWeight` före anropet till Supabase. Använd `logged_at: loggedAt` i raden. Lägg anropet `void exportWeightToHealth({ userId: user.id, weightKg: parseFloat(weight), loggedAt });` först i den lyckade `else`-grenen, före `updateWeightAndGoals`. Använd returvärdet `failed` för separat återkoppling om exporten, eftersom viktloggen redan är sparad. Aktivera samtidigt reglaget i `src/components/health-settings.tsx`, ersätt borttagningen av `android.permission.health.WRITE_WEIGHT` med en vanlig deklaration och uppdatera integritetspolicyn och butikssvaren med vilka viktmätningar som skrivs.
- **Passets export:** Efter val av plugin som stöder fullständiga träningspass, lägg exportanropet efter ett lyckat `save_training_session` i `src/components/training/session/focus-session.tsx` respektive `src/components/training/starter-session.tsx`. Utepass sparas i `saveOutdoorSession` i `src/lib/outdoor/sessions.ts`. Skicka det sparade passets stabila ID och start- och sluttid till exporten så att en omkörning kan kännas igen. Behåll Viktios ursprungs-ID och passets tidsintervall när importer jämförs.
- **Tidigare kopplingar:** När en befintlig användare uppdaterar är alla sex val av. Den tidigare kopplingen identifierade enheten och saknade konto-ID, så användaren väljer vilka uppgifter den vill dela på nytt.
