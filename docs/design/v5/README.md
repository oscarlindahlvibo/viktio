# Före och efter · v5-a

375 CSS-px, skalfaktor 1, svensk lokal och Stockholm-tidszon. Komprimerade WebP, kvalitet 80. Bilderna är helsidesskärmbilder från en 375 × 900-webbläsarvy; den fasta navigeringen ligger därför kvar vid skärmens nederkant även när dokumentet är längre. Inga bilder är mockade layouter.

| Vy | Före, ljust | Efter, ljust | Före, mörkt | Efter, mörkt |
| --- | --- | --- | --- | --- |
| Idag | [Bild](fore-idag-light-375.webp) | [Bild](efter-idag-light-375.webp) | [Bild](fore-idag-dark-375.webp) | [Bild](efter-idag-dark-375.webp) |
| Startsida | [Bild](fore-startsida-light-375.webp) | [Bild](efter-startsida-light-375.webp) | [Bild](fore-startsida-dark-375.webp) | [Bild](efter-startsida-dark-375.webp) |
| Inloggning | [Bild](fore-inloggning-light-375.webp) | [Bild](efter-inloggning-light-375.webp) | [Bild](fore-inloggning-dark-375.webp) | [Bild](efter-inloggning-dark-375.webp) |

Tidigare skickade `/` utloggade vidare till `/login`, så dessa två före-bilder är identiska. Nu har utloggade en egen välkomstvy. Inloggade skickas fortsatt till Idag eller onboarding beroende på profilens status.

Extra: [registrering, ljust](efter-registrering-light-375.webp), [registrering, mörkt](efter-registrering-dark-375.webp), [Idag med pausade poäng](efter-idag-pausat-375.webp). Registreringsbildernas lokala testadress skickades aldrig till någon server.

## Metod och avgränsning

Chromium headless, via befintlig Playwright-installation. Körmiljön nekade normal flerprocessstart; `--single-process --no-zygote --disable-gpu` möjliggjorde lokal rendering. Vite-konfigurationen och autentiseringsstubben låg enbart i `/tmp`, utanför appens källkod. En Vite-plugin ersatte autentiseringsprovidern under granskningen. Samtliga nätverksanrop till andra värdar än den lokala utvecklingsservern fångades och besvarades lokalt. Inget konto skapades och ingen riktig databas eller server ändrades.

Samma deterministiska testuppgifter användes före och efter: dagsbudget 49, en frukost på 8 poäng, protein 22 g och veckopool 20. Detta är bildtestdata, inte produktionsdata. Det finns ingen testsida, specialroute eller stubb i produktionskoden. Tillfälliga granskningsservrar och stubbkonfigurationen togs bort efteråt.

Maskinella webbläsarkontroller: ingen horisontell överströmning i de tre huvudvyerna vid 375 px i båda teman; även `/`, `/login`, `/register`, `/app` vid 1280 px. Välkomstknappen når registrering, samtycke krävs för att aktivera registreringsknappen, inloggningsfält behåller e-posttyp och lösenordsautofyllning, en inloggad välkomstbesökare når Idag, datumbyte uppdaterar URL och pausat läge visar ingen poängring. Inga `pageerror` rapporterades. Inloggnings- och registreringsformulären skickades inte in; riktig autentisering är inte verifierad i detta jobb.
