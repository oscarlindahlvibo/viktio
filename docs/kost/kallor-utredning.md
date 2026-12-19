# Svenska märkesvaror i Viktio

Granskat 2026-12-19. **Ansök om Dabas först.** API-avgiften är 0 kr. Mät sedan vilka skannade varor som fortfarande saknas efter Dabas och Open Food Facts. En licens för Validoo är intressant först när GS1 bekräftat rättigheterna och visat hur många luckor tjänsten täcker.

Antalen nedan avser olika urval. En databas kan omfatta storpack, flera förpackningsnivåer, utgångna produkter och andra varor än mat. En butik kan sakna lokala artiklar på nätet. Antalen kan därför varken summeras eller användas som bevis för nationell täckning.

## Dabas

[Varför Dabas](https://www.dabas.com/why) anger cirka 47 000 produkter, med tyngdpunkt på livsmedel och foodservice. [OpenAPI, ArticleModel](https://api.dabas.com/swagger/v1/swagger.json) omfattar GTIN, artikel-id, namn, varumärke, nettoinnehåll, ingredienser, näringsdeklarationer, bilder och produktblad. Fält kan saknas. Undersök särskilt kedjornas egna märken och andelen konsumentförpackningar.

[Kom igång](https://www.dabas.com/onboard) → ”Jag vill bli användare av Dabas Webservice API”. Anslutning och användning är gratis. Ange företag, organisationsnummer, e-post, telefon, användningsområde och kontaktperson. Frågor till Delfi Marknadspartner, info@delfi.se eller 08-522 243 00.

[Allmänna villkor för Dabas Webservice API](https://dabas.blob.core.windows.net/dabas-public/Allma%CC%88nna%20villkor%20DABAS%20-%20Dabas%20webservice%20API.pdf), första och sista stycket, medger ”fri användning av våra uppgiftslämnares artikelinformation” och kräver ”Om man publicerar information från Dabas måste källan (Dabas) anges.” Delfi kan stänga av användare vid missbruk och ansvarar inte för innehållet. Visa **Källa: Dabas** med länk till produktbladet även när värden normaliserats. Behåll källhistorik vid sammanslagning. Avvakta separat besked om bildrätt och om eventuell vidareutgivning av hela databasen.

### Körning efter godkänd ansökan

Ge serverprocessen DABAS_API_KEY via hemlighetshanteraren. API:t kräver frågeparametern apikey. Stäng av URL-loggning även i proxy och övervakning. Använd aldrig en Vite-variabel. Börja med ett [produktblad](https://www.dabas.com/productsheet/07311631014223).

```sh
node scripts/foods/dabas.mjs fetch 07311631014223
node scripts/foods/dabas.mjs convert
```

[Swagger](https://api.dabas.com/Help) beskriver GET under /DABASService/V2. fetch --all läser articles/json (ArticleGTINModel[]) och sedan article/gtin/{gtin}/json (ArticleModel) sekventiellt med en sekund mellan anropen. Bekräfta först tillåten takt och fråga om en effektivare initial export. Vid 47 000 uppslag tar bara pauserna cirka 13 timmar. Klienten stannar vid anropsfel. Ingen automatisk återstart. För framtida uppdateringar finns articles/datetime/{datetime}/{format}. Kontrollera tidszon och avpubliceringar innan schemaläggning.

Varje lyckad körning ersätter respektive fil i /tmp/viktio-foods/dabas/. raw.ndjson innehåller artikel och hämtningstid. dabas.ndjson innehåller viktio-food-v1. Efter fel kan en ofullständig fil med process-id ligga kvar. Kontrollera slutstatus före import. Konverteringen väljer första deklaration för 100 g eller 100 ml utan angiven tillagning eller med UNPREPARED. Den avstår från portionsomräkning och antagen densitet. Rader utan identifierare, namn, produktlänk eller användbar näring utelämnas. Saknade näringsvärden och bilder blir null.

Testfilen är syntetisk enligt ovanstående schema och [GS1 T4073](https://gs1.se/guider/dokumentation/sv-testkodlistor/t4073-naringsamne/). Endast koden kommer från produktbladet. Inget komplett öppet JSON-exempel verifierades. Jämför verkliga svar för dryck, fast vara och tillagad produkt före full körning. Kontrollera särskilt kodvärden, svenska texter, nettoinnehåll, konsumentnivå och näringsbas mot etiketten.

## GS1 Sweden och Validoo

[Snabbfakta](https://gs1.se/validoo-for-aterforsaljare/) anger 300 000 produkter och 100 000 unika GTIN med bilder, över flera branscher. Be om ett urval svenska livsmedel med GTIN, förpackning, näring per 100 g/ml och ingredienser via formuläret på samma sida. Begär offert för en kommersiell app.

[Prislista, privata företag](https://gs1.se/kundservice/priser/) och [engelsk prislista](https://gs1.se/en/faq/price-lists/) anger följande årsavgifter i SEK. Bekräfta aktuell offert inklusive eventuell speciallicens.

| Avtal | Omfattning | Lägsta omsättningsklass | Årsavgift |
|---|---|---|---:|
| Receiver | Lanserade varor | 0–10 MSEK | 25 410 |
| Buyer | Även före lansering | 0–500 MSEK | 78 540 |

[Receiver-villkor §2.3–2.4](https://gs1.se/wp-content/uploads/sites/2/2022/08/avtalsvillkor-validoo-receiver.pdf) begränsar kommersiellt tillgängliggörande ”utan skriftligt godkännande från GS1”. Undantaget gäller kundens eget sortiment. Viktio säljer inte de registrerade varorna. Be om uttrycklig rätt till lagring, normalisering, poängberäkning, visning och uppdateringar samt separat bildlicens. Utgå inte från att Buyer löser detta.

[API-guiden, Hämta artikelinformation](https://gs1.se/guider/api/) anger att ”Mängden information du kan hämta beror på vilket Validoo-avtal du har.” Kundavtal och godkännande av API-villkor krävs. [REST TradeItemInformation v2.2, §1](https://gs1.se/en/wp-content/uploads/sites/2/2023/05/gs1_rest_tradeiteminformation_v2.2.pdf#page=5) beskriver sökning och GS1 XML men anger att autentiseringsguiden skickas separat efter aktivering. Därför ingen körbar Validoo-klient i detta jobb. Begär aktuell autentiseringsguide, testsvar och teståtkomst vid offert.

## Butikernas webbshoppar

Inget publikt partnerprogram eller officiellt API med rätt att lagra och publicera hela produktregistret kunde verifieras för någon av de sex kedjorna. Inget verifierat listpris. Begär offert via respektive kundservice till ansvarig för artikeldata eller e-handel. Be i första hand om ett avtalat flöde för egna märken. Efterfråga GTIN, namn, varumärke, mängd, näring, ingredienser och separata bildrättigheter. Produktbilder och deklarationer på en butikssida ger ingen garanti för exporterbara EAN eller fullständiga värden. Ingen produktinsamling har gjorts.

Utdragen ur robots.txt gäller gruppen * på angiven värd. De beskriver tekniska begränsningar och ger ingen återpubliceringslicens. Se även [databasdirektivet, artikel 7.1 och 7.5](https://eur-lex.europa.eu/legal-content/SV/TXT/?uri=CELEX:31996L0009) om väsentliga uttag och upprepade systematiska uttag.

| Källa och storlek | robots.txt | Villkor och beslut |
|---|---|---|
| ICA Maxi [29 000–38 000 inklusive specialvaror](https://www.icagruppen.se/om-ica-gruppen/var-verksamhet/vara-bolag/ica-sverige/) | [Handla](https://handla.ica.se/robots.txt) `Disallow: /handla/browser`, [www](https://www.ica.se/robots.txt) `Disallow: /produkt/*/*/*/*/` | [Köpvillkor §1](https://www.ica.se/handlaonline-kopvillkor/) gäller ”mellan konsumenten (”Du”) och ICA-butiken”. Ingen rätt till dataexport framgår där. Kontakta ICA Sverige centralt om egna märken och lokala variationer. |
| Coop, [cirka 17 000 i Karlshamn](https://www.coop.se/Globala-sidor/OmKF/Konsumentforeningar/Coop-Karlshamn/Butiker/Stora-Coop-Karlshamn/) | [Coop](https://www.coop.se/robots.txt) `Disallow: /handla/sok/*` | [Användarvillkor §7.1](https://www.coop.se/coop-kundservice/anvandarvillkor/) anger att Coop eller dess licensgivare ”äger samtliga rättigheter”. Fråga Coop Sverige om leverantörsflöde. |
| Willys, aktuellt antal okänt | [Willys](https://www.willys.se/robots.txt) `Disallow: /sok`, `Crawl-delay: 10`, `Visit-time: 0400-0845` UTC | [Willys Plus §9](https://www.willys.se/artikel/kundservice/villkor-for-willys-plus) omfattar webb och app, ”endast tillåtet för ditt personliga bruk”. Begär tillstånd via Axfood. |
| Hemköp, aktuellt antal okänt | [Hemköp](https://www.hemkop.se/robots.txt) `Disallow: /*?q=`, `Crawl-delay: 10` | [Användarvillkor §15](https://www.hemkop.se/artikel/anvandarvillkor/) anger ”inte tillåtet utan tillåtelse från Hemköp” för annan användning. Begär uttryckligt tillstånd även för Hemköp. |
| City Gross, aktuellt antal okänt | [City Gross](https://www.citygross.se/robots.txt) `Disallow: /loop54/` samt två kontosökvägar | [Allmänna villkor](https://www.citygross.se/kundservice/allmanna-villkor/allmanna-villkor) hittades i webbplatskartan men brödtexten kunde inte läsas. Inget verifierat avtalscitat. Begär villkoren och skriftligt besked från City Gross. |
| Mathem, [tusentals varor](https://support.mathem.se/sv/article/22f458-hur-handlar-jag-p%C3%A5-mathem) | [Mathem](https://www.mathem.se/robots.txt) `Disallow: /*/?*filter_*`, identifierbar bot och respekt för Retry-After | [Allmänna villkor, användning av tjänsten](https://www.mathem.se/se/legal/allmanna-villkor/) förbjuder att ”hämta ut, kopiera eller samla in produktinformation” utöver egen handel. Endast separat avtal. |

## Övriga källor

- [Livsmedelsverket, Licens och Resultat](https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen). Drygt 2 500 livsmedel och maträtter, över 50 näringsämnen. Gratis API, CC BY 4.0. ”Livsmedelsverket ska anges som källa.” Ange även licens och bearbetning. Behåll befintlig import för basvaror. Ingen generell GTIN- eller bildkatalog.
- [Kassalapp API](https://kassal.app/api) har över 50 000 produkter med norsk inriktning, priser och produktuppgifter. Svensk GTIN-, närings- och bildtäckning är okänd. [Pris, Hobby respektive Bedrift](https://kassal.app/pris) anger ”Ingen kommersiell bruk” för Hobby och 750 NOK/månad eller 9 000 NOK/år exklusive moms för Bedrift. Fråga via API-sidan om svensk täckning och lagrings- och visningsrätt innan köp. Låg prioritet.
- [EU:s dataportal om Open Food Facts](https://data.europa.eu/en/publications/use-cases/open-food-facts-collaborative-open-database-food-products-around-world) hänvisar till samma källa som v7-a. Följ [licensen](https://world.openfoodfacts.org/data) med ODbL-attribuering och pröva delningskravet innan en förenad databas publiceras. Håll källorna separerbara. Svenska antalet mäts i v7-a. Bilder har egna villkor.
- [EU-kommissionens JRC, FABLE](https://food-labels-explorer.jrc.ec.europa.eu/en/publication/food-and-beverages-labels-explorer-fable-website) ger jämförelser av näring mellan länder och kategorier. Ingen verifierad öppen svensk GTIN-export, bildlicens, artikelvolym eller API-tariff. Använd som jämförelseunderlag. Fråga JRC om återanvändning före eventuell import.

## Rekommenderad plan för Oscar

1. Ansök hos Dabas med följande text i användningsfältet.

   > Vi utvecklar Viktio, en kommersiell svensk kostapp. Vi vill lagra svenska livsmedelsartiklar i vår egen databas, normalisera enheter, beräkna poäng och visa namn, varumärke, GTIN, förpackning, ingredienser och näringsvärden med Dabas som källa och länk till produktblad. Vi planerar en initial synk följd av ändringshämtning. Vilken anropstakt och exportmetod rekommenderar ni, och hur hanteras avpubliceringar? Bekräfta gärna att användningen omfattas av villkoren och ange separat vad som gäller för bilder.

2. Börja med Dabas och v7-a utan ny betald datalicens. Kontrollera stickprov mot förpackningar. Låt v7-c jämföra nollutfyllda GTIN på samma förpackningsnivå, hålla isär g och ml och bevara källan för varje valt värde.
3. Mät varje månad både andel lyckade skanningar och andel unika efterfrågade GTIN med komplett näring. Redovisa saknade märken, butikskedjor, förpackningsstorlekar och konflikter separat. Separera viktvaror och lokala butikskoder. Låt användare rapportera saknade etiketter för granskning.
4. Skicka en lista med saknade GTIN utan personuppgifter till GS1 och respektive leverantör först efter överenskommelse. Jämför offert per nytillkommen användbar artikel. Prioritera direktavtal för återstående egna märken. Utan en aktuell referenslista över allt som säljs går det bara att redovisa uppmätt täckning.
