# Viktio · Egen riktning

En varm, stadig identitet för matglädje och vanor som håller. Djup skogsgrön bas, varmt papper, koppar och saffran. Ingen ljus mint som bärande färg. Inter är appens befintliga, lokalt lagrade brödtypsnitt; logotypens bokstäver är egna SVG-banor och behöver inget typsnitt.

## Logotyp

![Tre originalriktningar](koncept.webp)

**Val: 01, Egen riktning.** Ett öppet, asymmetriskt V byggt av två mjuka former. Det är lättare att läsa i små storlekar än kompassens inre detaljer och har en tydligare koppling till namnet än det arkitektoniska monogrammet. Formen signalerar utrymme och riktning utan att använda våg, kroppssilhuett, prestationspil eller löv. Symbol och ordmärke är handskriven SVG, utan inbäddade bilder eller fontberoenden. De andra två riktningarna finns kvar på jämförelsearket.

Original: `public/brand/symbol.svg`, `wordmark.svg`, `logo.svg`. Varje format finns också med suffix `-light.svg` (mörkgrön), `-dark.svg` (varmvit) och `-mono.svg` (svart). Original utan suffix använder `currentColor`. I React används `BrandLogo`, som följer komponentens texttoken och har det tillgängliga namnet Viktio. `symbolOnly` används vid små storlekar.

Låt minst en fjärdedels symbolbredd vara fri runt märket. Använd symbolen ensam vid 16–24 px; använd kombinationen från cirka 112 px bredd. Behåll proportionerna. Lägg inte skuggor eller konturer på logotypen. Appikonen använder saffranssymbol på mörkgrön botten, med ett diskret geometriskt färgfält. Den levereras utan inritad rundning för iOS och maskbara PWA-ikoner; respektive plattform maskar själv. Android har dessutom en egen rund legacy-export och separata adaptiva lager.

![Rasterprov i små storlekar, förstorat två gånger](storleksprov.webp)

Lifesum-referenserna har bara använts för principerna tydlig hierarki, stora siffror, rikare heroytor och kategorifärg. Inga bilder, logotyper, typsnittsfiler eller layoutdelar har kopierats från referenserna. Ingen formell varumärkesrättslig kontroll har gjorts.

## Tokens för kommande jobb

CSS-variablerna innehåller HSL-kanaler utan omslutande `hsl()`. Samma namn finns i Tailwind, exempelvis `bg-category-training-soft text-category-training`. Alla tidigare tokennamn finns kvar. Färgdefinitionerna i Tailwind stöder också transparens, exempelvis `border-hero-foreground/20`.

| Användning | Tokens | Regel |
| --- | --- | --- |
| Grundytor och text | `background`, `foreground`, `card`, `card-foreground`, `surface`, `muted`, `muted-foreground` | Normal text och hjälpinformation på appens ytor. |
| Varumärke | `brand`, `brand-soft`, `primary`, `primary-foreground` | `brand` är text/ikon. Knappar använder alltid paret `primary` + `primary-foreground`. Mörkt läge har en varm knapp med mörk text. |
| Varm accent | `energy`, `energy-foreground`, `highlight` | Saffran använder mörk text från `energy-foreground`. `highlight` är en starkare koppartext i ljust läge. |
| Hero | `hero-from`, `hero-via`, `hero-to`, `hero-foreground`, `hero-accent`, `hero-track` | Använd `.brand-hero` för gradienten. Vit text: `hero-foreground`. Gul text/ring: `hero-accent`. Spårets färg är dekorativ. |
| Frukost | `category-breakfast`, `category-breakfast-soft` | Ockra på varm, ljus yta; omvänt i mörkt läge. |
| Lunch | `category-lunch`, `category-lunch-soft` | Skogsgrön. |
| Middag | `category-dinner`, `category-dinner-soft` | Plommon. |
| Mellanmål | `category-snack`, `category-snack-soft` | Terrakotta. |
| Träning | `category-training`, `category-training-soft` | Dämpad blå. |
| Utveckling | `category-progress`, `category-progress-soft` | Ljung. |
| Kostupplägg | `category-nutrition`, `category-nutrition-soft` | Varm mässing. |
| Status, formulär, diagram | Befintliga `success`, `warning`, `destructive` och respektive `*-foreground`; `border`, `input`, `ring`, `chart-1`–`chart-5` | Behåll semantiken. Ingen ändring av diagrammens befintliga färger. |

**Till kostuppläggs-, framstegs- och träningsjobben:** använd tokennamnen ovan. Ingen hex, inga standardfärger som `text-green-500`, inga färgtoner konstruerade i komponenter. Kategoritext ska ligga på motsvarande `*-soft`; byt aldrig till vit text på dessa ljusa ytor. Använd text och symbol utöver färg för att förmedla kategori eller status. Använd inte transparens på brödtext; kontrasttabellen gäller ogenomskinliga textfärger.

`.brand-orbit` är en dekorativ, mörk linje. Den kan bara göra herons bakgrund mörkare, så den försämrar inte kontrasten för den vita eller saffransfärgade texten. Herogradienten är avsiktligt djup i båda lägen. Sidans bakgrund och navigering följer temat.

## Kontrast

Beräknat från de faktiska HSL-värdena i `src/index.css` med relativ sRGB-luminans och `(Lljus + 0,05) / (Lmörk + 0,05)`. Vanlig text kräver minst 4,5:1. Varje gradientsegment har kontrollerats på 1 001 positioner i sRGB, inklusive ändpunkter. Samma kontroller finns i Vitest; testerna täcker dessutom text på övriga basytor, formulärkanter och fokusfärg (minst 3:1).

| Text / yta | Ljust | Mörkt |
| --- | ---: | ---: |
| `foreground` / `background` | 10.75:1 | 15.70:1 |
| `foreground` / `card` | 11.61:1 | 13.41:1 |
| `foreground` / `surface` | 11.61:1 | 11.91:1 |
| `muted-foreground` / `background` | 5.37:1 | 9.22:1 |
| `muted-foreground` / `card` | 5.80:1 | 7.88:1 |
| `muted-foreground` / `surface` | 5.80:1 | 7.00:1 |
| `muted-foreground` / `muted` | 4.83:1 | 6.49:1 |
| `brand` / `background` | 7.05:1 | 10.88:1 |
| `brand` / `brand-soft` | 6.28:1 | 6.52:1 |
| `highlight` / `background` | 6.01:1 | 9.52:1 |
| `primary-foreground` / `primary` | 9.74:1 | 7.03:1 |
| `destructive-foreground` / `destructive` | 6.94:1 | 9.22:1 |
| `success-foreground` / `success` | 7.73:1 | 7.45:1 |
| `warning-foreground` / `warning` | 6.60:1 | 6.52:1 |
| `energy-foreground` / `energy` | 7.99:1 | 7.99:1 |
| `category-breakfast` / `category-breakfast-soft` | 5.37:1 | 7.62:1 |
| `category-lunch` / `category-lunch-soft` | 5.85:1 | 6.99:1 |
| `category-dinner` / `category-dinner-soft` | 5.67:1 | 7.26:1 |
| `category-snack` / `category-snack-soft` | 5.10:1 | 6.54:1 |
| `category-training` / `category-training-soft` | 5.80:1 | 6.72:1 |
| `category-progress` / `category-progress-soft` | 4.94:1 | 6.81:1 |
| `category-nutrition` / `category-nutrition-soft` | 5.19:1 | 7.22:1 |
| `hero-foreground` / hela herogradienten, sämsta prov | 8.14:1 | 8.14:1 |
| `hero-accent` / hela herogradienten, sämsta prov | 5.12:1 | 5.12:1 |

Vit text har alltså minst **8,14:1** på heron. Färgparen ovan klarar AA för normal text i båda teman. Detta är verifiering av profilens specificerade färgpar, inte en fullständig tillgänglighetsrevision av alla vyer i appen. Poängringens grafik är `aria-hidden`; de exakta värdena står alltid i läsbar text. Inaktiva kontroller, tunna dekorationslinjer och illustrationers kulörer är inte textpar.

## Illustrationer

Åtta original i `public/illustrations`, både redigerbara SVG och 512 × 512 WebP med transparens. Geometriska pappersformer, stadiga konturer, samma skogsgrön/saffran/terrakotta som märket. Ingen akvarell eller fotolik imitation.

| Fil | Motiv |
| --- | --- |
| `breakfast.webp` | Frukostskål med frukt och bär |
| `lunch.webp` | Grönsaksskål |
| `dinner.webp` | Tallrik med fisk, grönsaker och potatis |
| `snack.webp` | Frukt och yoghurt |
| `empty-diary.webp` | Tom dagbok |
| `empty-search.webp` | Sökning utan träff |
| `empty-plan.webp` | Tom veckoplan |
| `goal.webp` | Vikt/mål |

Alla WebP-filer är under 12 kB och därmed under gränsen 60 kB. Måltidsbilderna används i Idag; frukost och lunch används också på välkomst-/autentiseringsvyerna. Tomlägesbilderna är levererade till kommande jobb, utan ändringar i deras vyer. Illustrativ färg är fast i SVG/WebP, medan alla komponentfärger styrs av tokens.

## Export och storlekar

Rasterisering: `@resvg/resvg-js` installerades enbart i `/tmp/viktio-v5-render`, och Pillow 12.3 användes för storlekar, maskning och WebP. Inga paket eller filer i projektets `node_modules` ändrades. SVG-originalen är källan; skala om från dem vid framtida ändringar. PNG-master: `public/brand/app-icon.png`, 1024 × 1024, RGB utan alpha.

| Plattform | Faktiska pixelstorlekar |
| --- | --- |
| iOS AppIcon | 20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024 |
| iPhone slots | 20, 29, 40 och 60 pt @2x/@3x |
| iPad slots | 20, 29, 40 och 76 pt @1x/@2x; 83,5 pt @2x |
| App Store | 1024 px @1x |
| Android legacy + round, mdpi/hdpi/xhdpi/xxhdpi/xxxhdpi | 48 / 72 / 96 / 144 / 192 |
| Android adaptiv förgrund och bakgrund, samma tätheter | 108 / 162 / 216 / 324 / 432 |
| PWA, any + maskable | 192 och 512 |
| Apple touch | 180 |
| Favicon | SVG; PNG 64; ICO 16, 32, 48 |

Androids `mipmap-anydpi-v26` refererar till separata för- och bakgrundslager i `mipmap-*`. Både vanlig och rund adaptiv ikon använder samma lager. Äldre drawable-resurser har också fått den nya symbolen/bottenfärgen. Alla befintliga Android- och iOS-splash-PNG har färgats och fått det nya märket med bibehållna bilddimensioner. Capacitors splashfärg är `#193d34`. Webbdokumentets temametadata är `#f8f4ec` / `#141d19` och manifestets temafärg `#193d34`.

Native resursernas filer och dimensioner är verifierade. Visning i Xcode, Android Studio, simulator och fysisk enhet återstår. Ingen `cap sync` eller driftsättning har körts.
