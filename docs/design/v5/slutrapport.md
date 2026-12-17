# Slutrapport · v5-a grafisk profil

## Klart

Tre logotypriktningar finns i [jämförelsearket](../profil/koncept.webp). Valet **Egen riktning** är ritat som egna SVG-banor: symbol, ordmärke och liggande kombination, med varianter för ljus/mörk bakgrund och enfärg. [Profilmanualen](../profil/profil.md) innehåller motiv, användning, tokennamn, kontrasttabell och alla ikonstorlekar.

1024-px masterikon, komplett iOS AppIcon-uppsättning och Contents.json, Androids legacy/round/adaptive-filer för alla fem tätheter, PWA-ikoner, Apple touch och favicon är exporterade. Befintliga splashbilder och Capacitors splashfärg har uppdaterats.

Färgsystemet omfattar skogsgrön bas, saffran/koppar, herogradient och sju kategoripar i båda teman. Befintliga tokennamn är kvar. Inga nya typsnitt eller paket i projektet. Åtta originalillustrationer finns som SVG och transparent WebP, 4 326–8 680 byte styck.

Apphuvudet använder logotypen och en profillänk. Idag har gradienthero, stor poängring och illustrerade måltidskort. Startsidan är nu en offentlig välkomstvy; befintlig omdirigering för inloggade är kvar. Inloggning och registrering följer profilen. Den tidigare länken och de förifyllda uppgifterna för demokonto är borttagna. Inga mockuppgifter har lagts i produktionskod. Poängberäkning och matloggningens datahantering har inte ändrats.

Tolv efterfrågade före-/efterbilder samt tre extrabilder finns i [bildöversikten](README.md). De har skapats med en lokal, tillfällig autentiseringsstubb och helt lokala nätverkssvar.

## Kontroller

- `npm run typecheck`: grön.
- `npm test -- --config /tmp/viktio-v5-production.config.mjs`: **920 godkända, 37 överhoppade tester**, 39 godkända och 2 överhoppade testfiler. Överhoppade tester räknas inte som verifierade.
- `npx vite build --config /tmp/viktio-v5-production.config.mjs`: grön. Vite varnar för en JavaScript-chunk över 500 kB; detta har inte åtgärdats inom profilarbetet.
- Den tillfälliga produktionskonfigurationen speglar repo-konfigurationens React-plugin och `@`-alias, utan stubbar. Enda ändamålet är att placera konfiguration/cache i `/tmp` och undvika skrivning genom `node_modules`-symlänken. Även befintliga `scripts/verify-data.mjs test` och `build` har passerat.
- Nya Vitest-kontroller testar profilens faktiska CSS-färger, hela gradienten, formulärkant/fokus, alla deklarerade iOS-dimensioner, samtliga Android-exportdimensioner, PWA-referenser och illustrationernas storleksgräns. Välkomstvyns autentiseringstillstånd och poängringens hero-variant har renderingstester.
- Vit text/hero-kontrast: minst **8,14:1**. Saffranstext/hero: minst **5,12:1**. Kategoritext/egen yta: **4,94–7,62:1** över båda teman. Full tabell och metod i profilmanualen.
- Lokal Chromium-kontroll: navigering, samtycke, formulärsemantik, inloggad omdirigering, datumbyte och pausade poäng passerar. Ingen horisontell överströmning vid 375 eller 1280 px i de granskade vyerna. Inga JavaScript-`pageerror`. Se [metod](README.md).
- `git diff --check`: grön.

Färgsökning över samtliga tilldelade komponenter och UI-primitiver:

```sh
rg -n '(#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(|(?:bg|text|border|stroke|fill)-(?:white|black|green|emerald|teal|red|orange|amber|yellow|blue|violet|purple|pink|rose|slate|gray|zinc|neutral|stone)(?:-|\b))' \
  src/components/brand \
  src/components/{app-shell,points-ring,meal-timeline,quick-actions,date-selector}.tsx \
  src/pages/{app,index,login,register}.tsx src/components/ui
```

Resultat: **0 träffar** (`rg` exitkod 1 = inga träffar). Färgkonstanter finns endast i de centrala färgdefinitionerna, bild-/ikonoriginalen och plattformsmetadata. Ingen komponent har hårdkodad färg.

## Ikonernas pixelstorlekar

| Resurs | Storlekar |
| --- | --- |
| iOS AppIcon, unika PNG | 20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024 |
| Android legacy och round: mdpi → xxxhdpi | 48, 72, 96, 144, 192 |
| Android adaptiv förgrund och bakgrund: mdpi → xxxhdpi | 108, 162, 216, 324, 432 |
| PWA | 192, 512 |
| Apple touch | 180 |
| Favicon | SVG, PNG 64; ICO 16, 32, 48 |

## Begränsningar och driftsättning

Inga nya migrationer. Ingen SQL har ändrats eller validerats med PGlite i detta jobb. Ingen databas, server, konto eller extern tjänst har ändrats. Inga commits, pushar eller `cap sync` har körts. `.env`, `package.json`, låsfil och `node_modules` har inte ändrats.

Riktig inloggning, kontoskapande, e-postbekräftelse och backendintegration har inte provats. De visuella kontrollerna använder stubbar. iOS-/Android-byggen, plattformarnas maskning/splashbeteende och fysisk enhet är inte verifierade. Profilens färgpar är kontrastmätta; övriga, ej tilldelade vyer har inte fått en full tillgänglighetsrevision. Någon formell varumärkesgranskning har inte gjorts.

Claude behöver efter granskning bygga och driftsätta webbappen enligt ordinarie flöde, samt bygga native-apparna från de uppdaterade resurserna. Kontrollera ikon, round/adaptive-maskning, splash och safe areas på simulator/enhet i båda teman. Ingen migration eller serverkonfiguration krävs för denna leverans. Kommande kostuppläggs-, utvecklings- och träningsjobb behöver använda de dokumenterade kategoritokensen; deras komponenter är inte ändrade här. Tomlägesillustrationerna är levererade men inte inkopplade i andras vyer.

Öppna frågor: inget tekniskt beslut hindrar kodgranskning. Visuellt slutgodkännande av märket och native-verifiering återstår.

## Ändrade filer

Listan nedan inkluderar nytillagda filer. Alla ligger inom briefens tilldelning.

```text
android/app/src/main/res/drawable-land-hdpi/splash.png
android/app/src/main/res/drawable-land-mdpi/splash.png
android/app/src/main/res/drawable-land-xhdpi/splash.png
android/app/src/main/res/drawable-land-xxhdpi/splash.png
android/app/src/main/res/drawable-land-xxxhdpi/splash.png
android/app/src/main/res/drawable-port-hdpi/splash.png
android/app/src/main/res/drawable-port-mdpi/splash.png
android/app/src/main/res/drawable-port-xhdpi/splash.png
android/app/src/main/res/drawable-port-xxhdpi/splash.png
android/app/src/main/res/drawable-port-xxxhdpi/splash.png
android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml
android/app/src/main/res/drawable/ic_launcher_background.xml
android/app/src/main/res/drawable/splash.png
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml
android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml
android/app/src/main/res/mipmap-hdpi/ic_launcher.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_background.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-mdpi/ic_launcher.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_background.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_background.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_background.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png
android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png
android/app/src/main/res/values/ic_launcher_background.xml
capacitor.config.ts
docs/design/profil/koncept.svg
docs/design/profil/koncept.webp
docs/design/profil/palette.json
docs/design/profil/profil.md
docs/design/profil/storleksprov.webp
docs/design/v5/README.md
docs/design/v5/efter-idag-dark-375.webp
docs/design/v5/efter-idag-light-375.webp
docs/design/v5/efter-idag-pausat-375.webp
docs/design/v5/efter-inloggning-dark-375.webp
docs/design/v5/efter-inloggning-light-375.webp
docs/design/v5/efter-registrering-dark-375.webp
docs/design/v5/efter-registrering-light-375.webp
docs/design/v5/efter-startsida-dark-375.webp
docs/design/v5/efter-startsida-light-375.webp
docs/design/v5/fore-idag-dark-375.webp
docs/design/v5/fore-idag-light-375.webp
docs/design/v5/fore-inloggning-dark-375.webp
docs/design/v5/fore-inloggning-light-375.webp
docs/design/v5/fore-startsida-dark-375.webp
docs/design/v5/fore-startsida-light-375.webp
docs/design/v5/slutrapport.md
index.html
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-120.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-152.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-167.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-180.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-20.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-29.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-40.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-58.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-60.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-76.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-80.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-87.png
ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-1.png
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-2.png
ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png
public/apple-touch-icon.png
public/brand/adaptive-foreground.png
public/brand/adaptive-foreground.svg
public/brand/app-icon.png
public/brand/app-icon.svg
public/brand/logo-dark.svg
public/brand/logo-light.svg
public/brand/logo-mono.svg
public/brand/logo.svg
public/brand/symbol-dark.svg
public/brand/symbol-light.svg
public/brand/symbol-mono.svg
public/brand/symbol.svg
public/brand/wordmark-dark.svg
public/brand/wordmark-light.svg
public/brand/wordmark-mono.svg
public/brand/wordmark.svg
public/favicon.ico
public/favicon.png
public/favicon.svg
public/icon-192.png
public/icon-512.png
public/illustrations/breakfast.svg
public/illustrations/breakfast.webp
public/illustrations/dinner.svg
public/illustrations/dinner.webp
public/illustrations/empty-diary.svg
public/illustrations/empty-diary.webp
public/illustrations/empty-plan.svg
public/illustrations/empty-plan.webp
public/illustrations/empty-search.svg
public/illustrations/empty-search.webp
public/illustrations/goal.svg
public/illustrations/goal.webp
public/illustrations/lunch.svg
public/illustrations/lunch.webp
public/illustrations/snack.svg
public/illustrations/snack.webp
public/manifest.json
src/components/app-shell.tsx
src/components/brand/brand-logo.tsx
src/components/brand/profile.test.ts
src/components/brand/welcome.test.tsx
src/components/meal-timeline.tsx
src/components/points-ring.tsx
src/components/ui/points-ring.test.tsx
src/index.css
src/pages/app.tsx
src/pages/index.tsx
src/pages/login.tsx
src/pages/register.tsx
tailwind.config.ts
```
