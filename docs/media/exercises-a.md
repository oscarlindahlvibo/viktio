# Övningsillustrationer A – nummer 1–40

Alla 40 övningar har två levererade bilder (80 filer). Inga nummer saknas.

## Underlag och framställning

README.md samt varje övnings `name`, `instructions`, `equipment` och `category` lästes före generering. Numreringen följer alfabetiskt sorterade `data/exercises/*.json`, 1-baserat. Endast tilldelade bildfiler och detta manifest har skapats/ändrats. Den befintliga referensbilden har inte ändrats.

Inbyggda imagegen användes. Referensbilden `media/exercises/_referens/referens.webp` ingick i varje generering. Slutlägen genererades med respektive startbild som referens; vid korrigering användes även utkast som underlag. Utkast/PNG-original ligger utanför worktree.

Gemensam promptspecifikation: en ensam kvinna enligt referensen, cirka 35 år, vanlig vältränad kropp, mörkbrun hästsvans, off-white kortärmad t-shirt, mörkgrå tights, vita träningsskor; modern mjuk platt illustration, dämpat varmgrått och sparsamt skogsgrönt #254B39, sömlös bakgrund #ECEAE4 och svag skugga; hel kropp och redskap, helst sidovy; inga texter, siffror, logotyper eller pilar. Rörelse och redskap preciserades per övning enligt tabellen nedan. Slutprompten krävde samma kamera, utsnitt, personstorlek, bakgrund och fasta stödpunkter: allt som inte rör sig ska ligga kvar på exakt samma plats.

## Kontroll

- Varje levererad bild granskades individuellt med `view_image`, inklusive konverterad WebP. Felaktiga utkast ersattes enligt tabellen.
- Samtliga 80 filer konverterades med `/usr/local/bin/cwebp -q 80 -resize 1024 1024`.
- Maskinell kontroll av RIFF/WEBP-header, bildmått och filstorlek: 80/80 godkända, samtliga 1024 × 1024.
- Filstorlek: 12 110–51 426 byte per bild, totalt 1 551 486 byte. Samtliga under 150 kB.
- Inga PNG-filer finns i `media/exercises`.
- Inga kodtester, typkontroller eller byggen kördes, enligt bildjobbets undantag. Inga migrationer eller server-/databasändringar.

Utsnitt och stödpunkter är visuellt jämförda; genererade bildpar är inte garanterat pixelidentiska. Övertoning i själva appen har inte verifierats eftersom inkoppling ligger utanför detta jobb. Claude behöver koppla in bildparen och kontrollera övertoningen där. Ingen driftsättning har gjorts.

## Manifest

`-0.webp` är startläget och `-1.webp` slut-/vändläget. Alla filer ligger i `media/exercises/`.

| Nummer | Slug | Status | Kommentar |
| --- | --- | --- | --- |
| 1 | 90-90-hoft | omgjord | Uppresta knän → begränsad höftrotation; första W-sittningen kasserad. |
| 2 | armhavningar-fotter-hojt | ok | Raka armar → sänkt bröst; tår på låg bänk. |
| 3 | armhavningar-kna | omgjord | Raka armar → grundare vändläge med bibehållen kroppslinje; första slutläget kasserat. |
| 4 | armhavningar-mot-bank | ok | Raka armar → bröst mot bänk; händer och fötter kvar. |
| 5 | armhavningar-smala | ok | Axelbrett grepp; raka armar → armbågar nära kroppen. |
| 6 | armhavningar | ok | Raka armar → sänkt bröst; händer strax utanför axelbredd. |
| 7 | axelpress | ok | Hantlar vid axlar → över huvudet. |
| 8 | bankpress-lutande | ok | Sträckta armar → stång mot övre bröst; lutad bänk och säkerhetsarmar. |
| 9 | bankpress-smalt | omgjord | Sträckta → böjda armar med smalt grepp; huvudstöd korrigerat. |
| 10 | bankpress | ok | Sträckta → böjda armar; plan bänk, bredare grepp och säkerhetsarmar. |
| 11 | barnets-position | ok | Statisk position med liten sänkning av övre rygg; stöd under pannan. |
| 12 | benpress-enben | ok | Ett ben nästan sträckt → böjt; glidande sits och fast fotplatta. |
| 13 | benpress | ok | Två ben nästan sträckta → böjda; glidande sits och fast fotplatta. |
| 14 | benspark | ok | Böjda knän → sträckta underben; rulle ovan anklarna. |
| 15 | bicepscurl-lutande | ok | Hängande hantlar → curl på lutad bänk; bortre armen delvis skymd i start. |
| 16 | bicepscurl | ok | Hängande hantlar → curl, handflator framåt. |
| 17 | bird-dog | ok | Fyrfota → motsatt arm och ben utsträckta. |
| 18 | brostpress-maskin | ok | Handtag nära bröst → framåtpressade; maskinens ram kvar. |
| 19 | brostryggsrotation | ok | Händer tillsammans → övre arm öppnad; knän kvar tillsammans. |
| 20 | broststretch | omgjord | Mild statisk stretch → liten bröstrotation; tvåpanelsutkast kasserat. |
| 21 | bulgarisk-utfallsbojning | ok | Högt → sänkt utfall med bakre fotens ovansida på bänk. |
| 22 | burpees | ok | Huk med händer i golv → hög planka; två faser ur burpee. |
| 23 | chins-assisterade | omgjord | Långa armar → haka över räcke; knästöd följer kroppen. Utsnitt omgjort för huvudutrymme. |
| 24 | chins | ok | Långa armar → haka över räcke; utan assistans. |
| 25 | crosstrainer | ok | Två trampfaser med fötter på pedaler och händer på rörliga handtag. |
| 26 | crunch-kabel | ok | Upprätt knästående → kontrollerad bålkrökning med rep nära huvudet. |
| 27 | crunch | omgjord | Vilande skuldror → litet skulderlyft; startens huvudläge korrigerat. |
| 28 | cykling | ok | Två trampfaser på cykel; fastspänd hjälm i båda. |
| 29 | dead-bug | omgjord | Armar upp/knän över höfter → motsatt arm och ben ut; huvudläge korrigerat. |
| 30 | dips-stol | ok | Långa armar → måttligt böjda armar; stol stödd mot vägg. |
| 31 | dips | ok | Långa armar → bekvämt dipdjup; fötter fria från golvet. |
| 32 | enbensmarklyft | ok | Enbensstående → höftfällning; hantel i motsatt hand mot stödbenet. |
| 33 | face-pull | omgjord | Sträckta armar → repändar vid huvudet; låg bortre hand korrigerad i flera försök. |
| 34 | farmer-walk | ok | Två korta stegpositioner med hantlar hängande vid sidorna. |
| 35 | frontboj | omgjord | Stående → knäböj med stång på främre axlar. Bakgrund och tröjärmar korrigerade. |
| 36 | gang-jogg | ok | Gångfas → lugn joggfas. |
| 37 | goblet-squat | ok | Stående → knäböj med kettlebell nära bröstet. |
| 38 | golvpress-hantlar | omgjord | Överarmar mot golv → hantlar över axlar; startens huvudläge korrigerat. |
| 39 | good-morning | ok | Stående → höftfällning med lätt stång på övre rygg; säkerhetsarmar. |
| 40 | hammercurl | ok | Hängande hantlar → curl med neutralt grepp och tummarna uppåt. |
