# v8-a · Vardag och svenska favoriter

150 nya grundrecept, 21 lättare varianter. Målet om cirka 150 grundrecept är uppnått. Inga befintliga recept, appfiler eller migrationer har ändrats.

Egna formuleringar och uppskattade mängder, ingen provlagning. Råvikter avser ätlig del; hel kyckling har inköpsvikt med ben i stegen. Alla huvudrätter ger fyra portioner. Värden för bakverk och bröd med utbyte i bitar avser en bit eller skiva, inte hela satsen. Schema version 1 valideras med produktionsschemats befintliga fältregler, lokalt utan det äldre obligatoriska fältet nr.

## Kontroll och beräkning

Katalog läst 2026-12-19T10:12:52.653Z, match_food kontrollerat 2026-12-19T10:12:52.653Z. Endast publika läsningar mot https://supabase.viktio.vibogruppen.se; apply_ingredient_match fångas lokalt och skickas aldrig till servern. 377 unika ingrediensrader, 114 valda katalogvaror. 393 publika befintliga recept lästes för namnkontroll. 150/150 rätter med 0 omatchade ingredienser i samtliga varianter.

Poäng beräknas med oförändrad produktionskod, v2, per ingrediensrad före portionsdelning. Näring är uppskattad från råvarorna; kryddor, vatten och buljong som parsern avsiktligt ignorerar räknas inte in. Bland annat buljongens salt underskattas därför. Fett och panering räknas fullt ut. Kalorier och poäng är beräkningar, inte provmätta värden.

Korpus SHA-256: `06993154507338a19f6954eb950066310b67c5c00443796e01a3670516f6b03a`. Reproducerbar kontroll: `node scripts/recipes/v8-a-check.mjs --live`. Lokal revisionsbild sparas i `/tmp/v8-a-audit.json`; den innehåller inga nycklar och kan användas med `--snapshot /tmp/v8-a-audit.json` så länge korpusen inte ändras. Exakta råvarumatchningar finns även i tabellen nedan. Likvärdiga katalogträffar kan ge ett annat UUID vid senare ommatchning, trots samma namn.

| Slug | Namn | Kategori | Måltid | Satsens utbyte | Poäng/portion eller bit klassisk / lättare | kcal/portion eller bit klassisk / lättare | Omatchade | Bildstatus teknisk |
|---|---|---|---|---|---:|---:|---:|---|
| kalvsylta-senap-potatis | Kalvsylta med senap och potatis | husman | dinner | 4 portioner | 12,8 / — | 438,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kolja-persiljesas | Kolja med persiljesås och potatis | fisk | dinner | 4 portioner | 10,2 / — | 461,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rodspatta-citron-potatis | Rödspätta med citronsmör och potatis | fisk | dinner | 4 portioner | 10,7 / — | 431,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| sill-graddfil-knackebrod | Sill med gräddfil, potatis och knäckebröd | husman | lunch | 4 portioner | 15,0 / — | 571,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rakor-agg-potatissallad | Räksallad med ägg och potatis | sallad | lunch | 4 portioner | 9,0 / — | 403,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| fiskgratang-rakor-dill | Fiskgratäng med räkor och dill | fisk | dinner | 4 portioner | 17,4 / — | 689,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| laxburgare-dillsas | Laxburgare med dillsås | fisk | dinner | 4 portioner | 17,3 / — | 689,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklinglarfile-svamp-pasta | Kycklinglårfilé med svamp och pasta | vardag | dinner | 4 portioner | 21,6 / 15,8 | 742,9 / 567,7 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kycklingfile-bacon-purjo | Kycklingfilé med bacon och purjolök | vardag | dinner | 4 portioner | 16,6 / 10,4 | 703,8 / 503,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| falukorv-ugn-senap-ost | Ugnsfalukorv med senap, ost och potatismos | husman | dinner | 4 portioner | 23,1 / — | 772,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| korvsoppa-rotfrukter | Korvsoppa med potatis och rotfrukter | soppa | dinner | 4 portioner | 12,7 / — | 512,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kassler-pasta-purjo | Kasslerpasta med purjolök | vardag | dinner | 4 portioner | 18,1 / — | 618,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kottfarspaj-tomat | Köttfärspaj med tomat | vardag | dinner | 4 portioner | 23,1 / — | 840,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-skinka-artor | Snabb pasta med skinka och ärtor | vardag | dinner | 4 portioner | 17,2 / — | 621,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-ostsas-broccoli | Pasta med ostsås och broccoli | vegetariskt | dinner | 4 portioner | 16,6 / — | 620,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kyckling-majssoppa | Kyckling- och majssoppa | soppa | dinner | 4 portioner | 6,6 / — | 396,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| tomatsoppa-makaroner | Tomatsoppa med makaroner och ostsmörgås | soppa | dinner | 4 portioner | 11,1 / — | 466,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| varma-mackor-svamp | Varma mackor med svampstuvning | vardag | lunch | 4 portioner | 12,2 / 8,8 | 444,6 / 357,1 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| bakpotatis-skinkrora | Bakad potatis med skinkröra | vardag | dinner | 4 portioner | 14,2 / — | 546,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| omelett-skinka-ost | Omelett med skinka och ost | vardag | lunch | 4 portioner | 13,6 / — | 517,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| scones-naturella | Naturella scones | bakat | breakfast | 8 bitar | 6,2 / — | 204,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| blabarsmuffins-vardag | Blåbärsmuffins | bakat | snack | 12 bitar | 7,1 / — | 216,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kladdkaka-kaffe | Kladdkaka med kaffe | bakat | snack | 12 bitar | 6,1 / — | 173,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pannacotta-vanilj-hallon | Vaniljpannacotta med hallon | bakat | snack | 4 portioner | 16,0 / — | 496,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| chokladmousse-gradde | Chokladmousse med mörk choklad | bakat | snack | 4 portioner | 19,0 / — | 564,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| flaskfile-senap-pasta | Fläskfilé i senapssås med pasta | vardag | dinner | 4 portioner | 21,5 / 16,4 | 714,5 / 558,5 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| flaskfile-tomat-mozzarella | Fläskfilé med tomat och mozzarella | vardag | dinner | 4 portioner | 15,6 / — | 536,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kotlett-purjograddsas | Kotlett i purjolöksgräddsås | husman | dinner | 4 portioner | 18,6 / 13,5 | 646,7 / 490,6 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kassler-ostsas-potatis | Kassler med ostsås och potatis | husman | dinner | 4 portioner | 18,6 / — | 588,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hamburgare-bacon-dressing | Baconburgare med ost och dressing | vardag | dinner | 4 portioner | 20,4 / — | 782,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hamburgare-svampstuvning | Hamburgare med svampstuvning | vardag | dinner | 4 portioner | 14,9 / — | 597,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lovbiff-senapsfyllning | Senapsfylld lövbiff med potatis | husman | dinner | 4 portioner | 19,5 / — | 623,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lovbiffsgryta-paprika | Lövbiffsgryta med paprika och ris | vardag | dinner | 4 portioner | 20,3 / — | 693,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| ryggbiff-pepparsas | Ryggbiff med pepparsås och potatis | husman | dinner | 4 portioner | 19,8 / — | 654,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rostbiff-varm-smorgas | Varm rostbiffsmörgås med lök | vardag | lunch | 4 portioner | 12,0 / — | 531,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hogrevsgryta-morot-graddfil | Högrevsgryta med morot och gräddfil | husman | dinner | 4 portioner | 18,5 / — | 663,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kottfars-potatispanna | Köttfärs- och potatispanna | vardag | dinner | 4 portioner | 12,6 / — | 575,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kottbullar-tomatsas-pasta | Köttbullar i tomatsås med pasta | vardag | dinner | 4 portioner | 16,6 / — | 739,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| farsbiffar-senapsgraddsas | Färsbiffar med senapsgräddsås och potatis | husman | dinner | 4 portioner | 20,9 / — | 786,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| farslada-pasta-ost | Färslåda med pasta och ost | vardag | dinner | 4 portioner | 19,0 / — | 785,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingfile-dragon | Kycklingfilé i dragonsås med potatis | vardag | dinner | 4 portioner | 13,8 / 8,7 | 609,9 / 453,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kycklingfile-citronpasta | Kycklingfilé med citronpasta | vardag | dinner | 4 portioner | 18,4 / — | 764,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kyckling-graddsas-artor | Kyckling i gräddsås med ärtor och ris | vardag | dinner | 4 portioner | 16,4 / 11,3 | 706,8 / 550,8 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kycklinglarfile-honung-senap | Kycklinglårfilé med honung och senap | vardag | dinner | 4 portioner | 21,9 / — | 686,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklinglarfile-tomatgryta | Kycklinglårfilé i tomatgryta med potatis | vardag | dinner | 4 portioner | 13,0 / — | 490,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lax-purjograddsas | Lax med purjolöksgräddsås och potatis | fisk | dinner | 4 portioner | 19,4 / 14,3 | 770,2 / 614,1 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| lax-senap-honung | Lax med senap, honung och ris | fisk | dinner | 4 portioner | 17,3 / — | 682,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| laxgratang-broccoli | Laxgratäng med broccoli och potatis | fisk | dinner | 4 portioner | 18,8 / — | 762,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| torsk-kaviargraddsas | Torsk med kaviargräddsås och potatis | fisk | dinner | 4 portioner | 13,5 / — | 606,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| torsk-bacon-artor | Torsk med bacon, ärtor och potatis | fisk | dinner | 4 portioner | 11,7 / — | 553,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingrisgratang-broccoli | Kyckling- och risgratäng med broccoli | vardag | dinner | 4 portioner | 16,6 / 13,4 | 698,9 / 616,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kycklingpastagratang | Kycklingpastagratäng med tomat | vardag | dinner | 4 portioner | 12,9 / — | 615,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kyckling-vitlok-tunnbrod | Kyckling i tunnbröd med vitlökssås | vardag | lunch | 4 portioner | 8,4 / — | 412,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hel-kyckling-paprika-vitlok | Hel kyckling med paprika och vitlök | vardag | dinner | 4 portioner | 16,5 / — | 689,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingklubbor-barbecuesas | Kycklingklubbor med egen barbecuesås | vardag | dinner | 4 portioner | 18,2 / — | 748,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| torsk-curry-apple | Torsk i curry med äpple och ris | fisk | dinner | 4 portioner | 16,4 / — | 651,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| sej-tomat-purjogryta | Sejgryta med tomat och purjolök | fisk | dinner | 4 portioner | 7,5 / — | 445,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| sej-osttacke | Sej med osttäcke och potatis | fisk | dinner | 4 portioner | 13,8 / 10,1 | 568,0 / 470,7 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kolja-citron-ugn | Ugnskolja med citron och potatis | fisk | dinner | 4 portioner | 9,0 / — | 407,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rodspatta-rakfyllning | Rödspätta med räkfyllning och ris | fisk | dinner | 4 portioner | 15,4 / — | 576,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| sill-loksas-potatis | Stekt sill med löksås och potatis | husman | dinner | 4 portioner | 17,0 / — | 670,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rakpaj-dill | Räkpaj med dill | vardag | dinner | 4 portioner | 18,4 / — | 666,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| fiskfarsbiffar-potatismos | Fiskfärsbiffar med potatismos | fisk | dinner | 4 portioner | 12,0 / — | 519,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| fiskgratang-curry | Fiskgratäng med curry och ris | fisk | dinner | 4 portioner | 16,0 / 10,6 | 640,5 / 478,0 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| korvgratinerad-pasta | Korv- och pastagratäng | vardag | dinner | 4 portioner | 23,4 / — | 805,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| frukostkorv-pepparrot | Frukostkorv med pepparrotssås | husman | dinner | 4 portioner | 21,6 / — | 751,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| korv-potatismos-boston | Korv med mos och gurkröra | husman | dinner | 4 portioner | 19,6 / — | 711,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| prinskorvspytt | Prinskorvspytt med ägg | vardag | dinner | 4 portioner | 19,6 / — | 720,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| skink-broccolipaj | Skink- och broccolipaj | vardag | dinner | 4 portioner | 21,7 / — | 738,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingpaj-purjo | Kycklingpaj med purjolök | vardag | dinner | 4 portioner | 19,0 / — | 719,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| laxpaj-spenat | Laxpaj med spenat | vardag | dinner | 4 portioner | 22,3 / — | 809,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| potatispurjogratang-skinka | Potatis- och purjolöksgratäng med skinka | vardag | dinner | 4 portioner | 18,4 / 12,4 | 650,3 / 481,2 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| pastagratang-skinka-tomat | Pastagratäng med skinka och tomat | vardag | dinner | 4 portioner | 16,8 / — | 648,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-bacon-champinjon | Pasta med bacon och champinjoner | vardag | dinner | 4 portioner | 17,3 / — | 684,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-skinka-senap | Pasta med skinka och senap | vardag | dinner | 4 portioner | 18,9 / — | 649,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| chokladmuffins-vardag | Chokladmuffins | bakat | snack | 12 bitar | 6,9 / — | 205,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| appelmuffins-kanel | Äppelmuffins med kanel | bakat | snack | 12 bitar | 7,1 / — | 213,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| bananmuffins-vardag | Bananmuffins | bakat | snack | 12 bitar | 7,1 / — | 223,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hallonmuffins-vardag | Hallonmuffins | bakat | snack | 12 bitar | 6,9 / — | 212,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kokostoppar-vardag | Kokostoppar | bakat | snack | 20 bitar | 4,1 / — | 115,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| havrekakor-vardag | Havrekakor | bakat | snack | 20 bitar | 3,8 / — | 115,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| syltkakor-hallon | Hallonsyltkakor | bakat | snack | 24 bitar | 3,7 / — | 99,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| citron-sockerkaka | Citronkaka | bakat | snack | 12 bitar | 7,6 / — | 226,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kanelrutor-apple | Äppelrutor med kanel | bakat | snack | 16 bitar | 6,3 / — | 190,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| filmjolkslimpa-havre | Filmjölkslimpa med havre | bakat | breakfast | 20 bitar | 3,7 / — | 135,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| havrescones-russin | Havrescones med russin | bakat | breakfast | 8 bitar | 6,6 / — | 245,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| ostfrallor-vardag | Ostfrallor | bakat | breakfast | 12 bitar | 7,7 / — | 262,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kladdkaka-vit-choklad | Kladdkaka med vit choklad | bakat | snack | 12 bitar | 7,7 / — | 220,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pannacotta-choklad | Chokladpannacotta | bakat | snack | 4 portioner | 18,3 / — | 542,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| chokladpudding-hemgjord | Hemgjord chokladpudding | bakat | snack | 4 portioner | 7,1 / — | 212,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| ugnsapple-havre | Ugnsäpplen med havresmul | bakat | snack | 4 portioner | 16,0 / — | 482,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| paron-smultacke | Päron med smultäcke | bakat | snack | 4 portioner | 16,0 / — | 498,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| barpaj-havre | Bärpaj med havre | bakat | snack | 4 portioner | 15,7 / — | 498,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| mannagrynspudding-bar | Mannagrynspudding med bär | bakat | snack | 4 portioner | 8,4 / — | 299,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| risgrynsmellanmal-hallon | Risgrynsmellanmål med hallon | mellanmal | snack | 4 portioner | 7,6 / — | 263,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| banangrot-kanel | Banangröt med kanel | frukost | breakfast | 4 portioner | 7,1 / — | 290,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hallonsmoothie-banan | Hallon- och banansmoothie | frukost | breakfast | 4 portioner | 7,1 / — | 295,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| aggsmorgas-kaviar | Äggsmörgås med kaviar | frukost | breakfast | 4 portioner | 7,7 / — | 340,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| skinktoast-senap | Skinktoast med senap | vardag | lunch | 4 portioner | 12,1 / — | 417,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| keso-frukt-havre | Keso med frukt och havre | mellanmal | snack | 4 portioner | 8,9 / — | 350,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-tonfisk-majs | Tonfiskpasta med majs | vardag | dinner | 4 portioner | 9,5 / — | 520,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-rakor-citron-dill | Räkpasta med citron och dill | vardag | dinner | 4 portioner | 16,3 / — | 587,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| pasta-tomat-gradde | Pasta med krämig tomatsås | vegetariskt | dinner | 4 portioner | 14,0 / 8,9 | 554,1 / 398,1 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| pasta-kottfars-creme-fraiche | Krämig färspasta | vardag | dinner | 4 portioner | 19,4 / 14,4 | 756,2 / 625,6 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| aggsallad-potatis | Äggsallad med potatis | sallad | lunch | 4 portioner | 8,5 / — | 357,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| skinksallad-pasta | Pastasallad med skinka | sallad | lunch | 4 portioner | 13,2 / — | 547,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kasslersallad-apple | Kasslersallad med äpple | sallad | lunch | 4 portioner | 12,0 / — | 391,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rakpasta-sallad-dill | Räkpastasallad med dill | sallad | lunch | 4 portioner | 11,2 / — | 476,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingsallad-currydressing | Kycklingsallad med currydressing | sallad | lunch | 4 portioner | 11,9 / — | 584,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| bakpotatis-tonfiskrora | Bakad potatis med tonfiskröra | vardag | dinner | 4 portioner | 12,0 / — | 539,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| broccolisoppa-ostsmorgas | Broccolisoppa med ostsmörgås | soppa | dinner | 4 portioner | 11,9 / — | 476,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kyckling-nudelsoppa-vardag | Kycklingnudelsoppa med morot | soppa | dinner | 4 portioner | 8,2 / — | 443,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| potatis-ostsoppa | Potatis- och ostsoppa | soppa | dinner | 4 portioner | 12,3 / — | 425,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| blomkalsgratang-skinka | Blomkålsgratäng med skinka och potatis | vardag | dinner | 4 portioner | 15,7 / — | 571,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rislada-skinka-artor | Rislåda med skinka och ärtor | vardag | dinner | 4 portioner | 17,4 / — | 638,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| fiskrisgryta-majs | Fisk- och risgryta med majs | fisk | dinner | 4 portioner | 8,9 / — | 518,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rakwrap-curry | Räkwrap med curry | vardag | lunch | 4 portioner | 9,1 / — | 365,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| aggrora-skinkmacka | Äggröra och skinka på rågbröd | frukost | breakfast | 4 portioner | 10,7 / — | 423,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| tonfiskmacka-rora | Tonfisksmörgås med gurka | vardag | lunch | 4 portioner | 9,1 / — | 399,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| potatisomelett-ost | Potatisomelett med ost | vegetariskt | lunch | 4 portioner | 11,5 / — | 475,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| makrillmacka-agg | Makrillmacka med ägg | fisk | lunch | 4 portioner | 10,7 / — | 458,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kottbullar-stuvade-makaroner | Köttbullar med stuvade makaroner | husman | dinner | 4 portioner | 21,1 / — | 812,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingpasta-majs | Kycklingpasta med majs | vardag | dinner | 4 portioner | 15,8 / 11,6 | 720,9 / 612,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kottfarssoppa-potatis | Köttfärssoppa med potatis | soppa | dinner | 4 portioner | 9,7 / — | 472,2 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hel-kyckling-citron-oregano | Hel kyckling med citron och oregano | vardag | dinner | 4 portioner | 16,4 / — | 692,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| spaghetti-kottfarssas-klassisk | Spaghetti med vanlig köttfärssås | vardag | dinner | 4 portioner | 13,7 / — | 619,1 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lovbiff-pressad-potatis-pepparrot | Lövbiff med pressad potatis och pepparrotskräm | husman | dinner | 4 portioner | 17,6 / — | 549,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lovbiff-tunnbrod-senapskram | Lövbiff i tunnbröd med senapskräm | vardag | lunch | 4 portioner | 12,2 / — | 405,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| plankstek-vardag-bearnaise | Vardagsplankstek med potatismos och bearnaise | husman | dinner | 4 portioner | 24,3 / — | 777,0 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| entrecote-vitlokssmor-rostad-potatis | Entrecôte med vitlökssmör och rostad potatis | vardag | dinner | 4 portioner | 16,6 / — | 573,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| ryggbiff-loksky-potatis | Ryggbiff med löksky och kokt potatis | husman | dinner | 4 portioner | 13,9 / — | 491,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| rostbiff-kramig-potatissallad | Rostbiff med krämig potatissallad | husman | dinner | 4 portioner | 19,9 / — | 653,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| skinkschnitzel-artor-potatis | Skinkschnitzel med ärtor och potatis | husman | dinner | 4 portioner | 20,0 / — | 676,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| flaskkotlett-senapssas-potatis | Fläskkotlett i senapssås med potatis | husman | dinner | 4 portioner | 20,0 / — | 672,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| flaskfile-paprikasas-pasta | Fläskfilé i paprikasås med pasta | vardag | dinner | 4 portioner | 21,1 / 15,3 | 726,0 / 550,8 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| flaskfile-apple-timjan-ris | Fläskfilé med äpple och timjan | vardag | dinner | 4 portioner | 21,8 / 16,5 | 674,0 / 535,3 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kassler-broccoligratang-ris | Kassler- och broccoligratäng med ris | vardag | dinner | 4 portioner | 19,1 / 16,1 | 645,7 / 569,8 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| falukorv-potatisplat-paprika | Falukorv på plåt med potatis och paprika | vardag | dinner | 4 portioner | 19,3 / — | 680,6 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| snabb-korvpasta-tomat | Snabb korvpasta med tomatsås | vardag | dinner | 4 portioner | 17,4 / — | 675,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kottfars-ostfyllda-biffar-mos | Ostfyllda färsbiffar med potatismos | husman | dinner | 4 portioner | 19,4 / — | 729,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hogrevsgryta-lattol-potatis | Högrevsgryta med lättöl och potatis | husman | dinner | 4 portioner | 17,8 / — | 666,3 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| cheeseburgare-lok-senapsdressing | Cheeseburgare med stekt lök och senapsdressing | vardag | dinner | 4 portioner | 18,5 / — | 711,8 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kyckling-senapsgratang-potatis | Kycklinggratäng med senap och potatis | vardag | dinner | 4 portioner | 17,5 / 11,0 | 707,7 / 515,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| kycklinglarfile-citron-ris | Kycklinglårfilé med citron och ris | vardag | dinner | 4 portioner | 15,9 / — | 516,5 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| hel-kyckling-apple-graddsas | Hel kyckling med äpple och gräddsås | husman | dinner | 4 portioner | 23,1 / — | 867,9 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingspett-paprika-yoghurtsas | Kycklingspett med paprika och yoghurtsås | vardag | dinner | 4 portioner | 11,0 / — | 528,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| kycklingschnitzel-potatis-artor | Kycklingschnitzel med potatis och ärtor | vardag | dinner | 4 portioner | 15,1 / — | 685,7 / — | 0 / — | 1024 × 1024, WebP < 200 kB |
| lax-dilltacke-potatis | Lax med krämigt dilltäcke och potatis | fisk | dinner | 4 portioner | 18,1 / 13,5 | 686,3 / 566,8 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| sej-senapsgraddsas-ris | Sej i senapsgräddsås med ris | fisk | dinner | 4 portioner | 15,9 / 10,8 | 639,5 / 484,9 | 0 / 0 | 1024 × 1024, WebP < 200 kB |
| torsk-tomat-ostgratang | Torskgratäng med tomat och ost | fisk | dinner | 4 portioner | 13,2 / — | 559,4 / — | 0 / — | 1024 × 1024, WebP < 200 kB |

## Valda råvaror och attribution

SLV-rader: Källa Livsmedelsverket (CC BY 4.0), version saknas där katalogen inte anger den. [Livsmedelsdatabasen](https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamne/livsmedelsdatabasen), [licens](https://creativecommons.org/licenses/by/4.0/). Viktio-rader: Viktio, egna uppgifter. Viktios poäng är beräknade separat från källans uppgifter.

| Katalog-ID | Valt namn | Källa | Källversion |
|---|---|---|---|
| cd03a17c-7b93-452c-a7d3-62520892b704 | Bakchoklad mörk | livsmedelsverket | Saknas |
| 6592079f-3700-4ced-906a-b8c193fee678 | Banan | viktio | Saknas |
| 548f4c12-ee1a-4809-8d2f-a8de7b05e97f | Blomkål | viktio | Saknas |
| 92ccca6b-2a50-464e-9528-1f9cf6436633 | Blåbär | viktio | Saknas |
| f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | Broccoli | viktio | Saknas |
| 80f284e6-3e8d-48da-b179-c610b8fdf211 | Bröd fullkorn råg fibrer ca 7% | livsmedelsverket | Saknas |
| 625e61e7-0d17-48d2-9c31-432e446a87ab | Bröd vitt fibrer ca 5% typ formfranska | livsmedelsverket | Saknas |
| f16bfe30-6f25-40f4-81b3-bd7bfc8758e7 | Bröd vitt mjukt m. mjölk fibrer ca 4% typ tunnbröd | livsmedelsverket | Saknas |
| b48ad5f4-5454-4539-a901-0d439b7211aa | Champinjon | livsmedelsverket | Saknas |
| 3bfae79a-f283-45e6-b537-de02134451de | Citronjuice färskpressad | livsmedelsverket | Saknas |
| 8ca58ac1-90a2-4180-a05d-d383148444b4 | Crème fraiche fett 34% | livsmedelsverket | Saknas |
| 6d72958f-33ab-44a0-92fd-9280c1a0223a | Filmjölk fett 3% berikad | livsmedelsverket | Saknas |
| 0852d66a-f042-4d82-bbe9-3b89e09a0d17 | Färskost cottage cheese naturell fett 4% | livsmedelsverket | Saknas |
| 24f217ad-076d-4afe-854e-7c9ab59d3a86 | Gelatinblad el. gelatinpulver | livsmedelsverket | Saknas |
| 3209625f-2a16-4b4b-b5f2-38b132e0ec84 | Gris bacon rå | livsmedelsverket | Saknas |
| 7e8531ca-2fb4-4df6-a4c3-b6a7c461f4ff | Gris bacon rå mager | livsmedelsverket | Saknas |
| 93b16237-5fd1-4899-906e-adbdd4d76a17 | Gris fläskfilé rå | livsmedelsverket | Saknas |
| 36df8e91-edb6-485d-954d-9b3385630f27 | Gris fläskkotlett rå fettkant 2 mm | livsmedelsverket | Saknas |
| 273c8fd7-4cbb-4011-8add-f3e4382b4fc8 | Gris kassler kotlettrad rökt | livsmedelsverket | Saknas |
| 0cd68565-2f09-4213-b439-cf701c88b53a | Gris skinka innanlår rå | livsmedelsverket | Saknas |
| f10231c5-0531-4df7-b495-b6e4e1f67b70 | Gris skinka rökt fett 6% | livsmedelsverket | Saknas |
| dab72d55-5036-4b09-875a-8ca3f1547361 | Gräddfil fett 12% | livsmedelsverket | Saknas |
| 25298fc7-9dd2-40ab-af0d-99cbc34bb6d3 | Gröna ärtor frysvara | livsmedelsverket | Saknas |
| fd62a1a1-f86a-456c-beb9-4a04646b9f4e | Gurka | viktio | Saknas |
| f5573701-835e-42c5-b65d-6cbced2f0848 | Gurka inlagd | livsmedelsverket | Saknas |
| 29a9cc57-7807-4bf7-9cf8-c26b0513369d | Hallon | viktio | Saknas |
| 4e2d1886-a3fc-4b5b-bf77-293723a263f8 | Hallonsylt | livsmedelsverket | Saknas |
| 51b49ef4-d7f6-4533-89c0-2ae86d31838b | Hamburgerbröd | livsmedelsverket | Saknas |
| 91054592-cba5-4728-87f4-b037d60a891b | Havregryn fullkorn | livsmedelsverket | Saknas |
| 2093b82c-c424-4981-bdf0-f12b1a6c9aad | Honung | livsmedelsverket | Saknas |
| b92d56c0-d36e-4571-8d9f-955f5ef280c7 | Hårt bröd fullkorn råg fibrer ca 16% typ sport | livsmedelsverket | Saknas |
| 7f09528d-f1b4-4092-899e-ef0a0e41b90d | Isbergssallat | livsmedelsverket | Saknas |
| ea1909a5-d080-47b1-bae5-3f88c4501ca3 | Kaffe bryggt | livsmedelsverket | Saknas |
| 39f93ec1-6d2b-4a75-99f4-deae5e9198df | Kakaopulver fett 20-22% | livsmedelsverket | Saknas |
| 0e01da5b-6142-453d-9595-74739862409d | Kalv bog rå | livsmedelsverket | Saknas |
| 4aebe1b9-b3bf-48a6-83f2-2ddb1b776c52 | Kokosflingor | livsmedelsverket | Saknas |
| a62b8359-7acd-4e97-926c-89e9c5db8cc0 | Kolja rå | livsmedelsverket | Saknas |
| 3846e517-c19b-40da-b357-89642c4c2e45 | Korv falukorv kött 58% | livsmedelsverket | Saknas |
| 447fe6a2-28b2-44b3-aa84-07cd664ddb90 | Korv frukostkorv kokt fett 23% kött 52% | livsmedelsverket | Saknas |
| dd0b94d0-62f4-4440-8e56-7f77ae3dc942 | Korv prinskorv kött 61% | livsmedelsverket | Saknas |
| 9b28fd57-131e-4b6f-8a11-bb28f6b39ebe | Korv varmkorv kött 51-54% | livsmedelsverket | Saknas |
| 7c349421-b14c-48ec-96f0-0392a408ad6a | Kyckling ben rå m. skinn | livsmedelsverket | Saknas |
| 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | Kyckling bröstfilé rå u. skinn | livsmedelsverket | Saknas |
| add41152-0f77-4cfc-89f1-63621e70b397 | Kyckling kött rå m. skinn | livsmedelsverket | Saknas |
| f39fe8f3-0eee-41d2-b8d3-f1a32da28a43 | Kyckling lår rå u. skinn | livsmedelsverket | Saknas |
| 61685b85-1dc7-4482-8a7e-08629b5297a0 | Lax odlad Norge fjordlax rå | livsmedelsverket | Saknas |
| 8b57afe8-5b8d-4f8b-b254-97a9d1d46af6 | Ljus sirap | livsmedelsverket | Saknas |
| 56123e98-d8f6-459e-a9d4-3cb5c3c634fb | Lättmjölk fett 0,5% berikad | livsmedelsverket | Saknas |
| c9678ae7-db2c-46dc-8982-21d747de91c6 | Lök gul | livsmedelsverket | Saknas |
| bc983f01-4887-423f-bcc3-e2d63272376a | Lök röd | livsmedelsverket | Saknas |
| 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | Majonnäs fett 80% | livsmedelsverket | Saknas |
| 0c5b293b-73ac-48eb-8ea8-fff9fbe07a73 | Majskorn konserv. u. lag | livsmedelsverket | Saknas |
| a828ab1a-d5f1-448a-bf18-826efa3e7b43 | Majsstärkelse | livsmedelsverket | Saknas |
| 33477465-67f1-4f82-ae52-42b7de75b9b9 | Makrill filé i tomatsås konserv. | livsmedelsverket | Saknas |
| d37580cb-f956-4d9b-abae-d533c7a03b85 | Mannagryn | livsmedelsverket | Saknas |
| 92a1ac76-4a23-42af-ae48-970787477d47 | Mini fraiche fett 5% | livsmedelsverket | Saknas |
| b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | Mjölk fett 3% berikad | livsmedelsverket | Saknas |
| 364e0adb-dfc1-4b13-8ca8-55b34a5b42bd | Morot | viktio | Saknas |
| b4ae7c36-fedf-4f18-b0eb-303cf3550a83 | Nudlar äggnudlar okokta | livsmedelsverket | Saknas |
| b9b8f49d-16ee-4b14-a7f5-c86a9c1d7152 | Nöt entrecôte rå | livsmedelsverket | Saknas |
| 0970ae95-7afb-4e25-abee-6b598c0dc30c | Nöt färs rå fett 10% | livsmedelsverket | Saknas |
| 4bac7d7f-1fbc-4652-88be-2cc21917108b | Nöt högrev rå fett bortskuret | livsmedelsverket | Saknas |
| 5032d96a-aa5c-4e21-9b62-38562f247e1c | Nöt innanlår rå | livsmedelsverket | Saknas |
| 60c05926-0c23-4a78-924d-f436140cca0a | Nöt rostbiff rå | livsmedelsverket | Saknas |
| 901cf7eb-4921-41b4-8a49-cc4ae00e12ed | Nöt rostbiff tillagad ugnsrostad u. salt | livsmedelsverket | Saknas |
| de87fa1d-ce34-444b-ae66-e177ef8ddb82 | Nöt ryggbiff rå | livsmedelsverket | Saknas |
| 96a741e8-0edd-44ad-9de9-fec626ab632d | Ost hårdost fett 17% | livsmedelsverket | Saknas |
| 24b46759-989e-4761-b212-d4e96f88bfb0 | Ost hårdost fett 28% | livsmedelsverket | Saknas |
| d8b8b0be-92b6-405a-89ec-9cc90a747ae1 | Ost mozzarella fett 18% | livsmedelsverket | Saknas |
| b4fcb6ab-73ab-4870-855d-96f31516f799 | Palsternacka | livsmedelsverket | Saknas |
| 1f0991fb-ab06-4851-8b19-4dc3636c0ecb | Paprika röd | viktio | Saknas |
| 0df4bf3d-0a4b-4847-bb39-ada870206e8d | Pasta okokt | livsmedelsverket | Saknas |
| 1e2348e7-2490-4344-8c58-c16101bf561e | Pepparrot | livsmedelsverket | Saknas |
| f6befb87-739b-41ea-ab3a-918e7943b789 | Persilja blad | livsmedelsverket | Saknas |
| bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | Potatis rå | livsmedelsverket | Saknas |
| b5d9c7fe-d2e1-4847-8c35-f80a644fb12f | Potatismjöl | livsmedelsverket | Saknas |
| 06012b00-73be-4789-a37a-998878ef3f11 | Purjolök | livsmedelsverket | Saknas |
| 044af127-5892-4811-97e2-36299d997d2a | Påläggskaviar original | livsmedelsverket | Saknas |
| 0eb45223-d178-4c58-9059-b4149ffb269a | Päron | viktio | Saknas |
| a44d2966-5fca-4064-83e7-a77f7ec17544 | Rapsolja | livsmedelsverket | Saknas |
| 3c1deb81-e41f-4ad7-bddf-bb846dfb4e01 | Ris basmati okokt | livsmedelsverket | Saknas |
| e8b56506-79ff-496c-8ac4-adbd8263b019 | Ris grötris rundkornigt okokt | livsmedelsverket | Saknas |
| 908c1b27-cf79-4471-b32b-c9e8a0b8a1b1 | Russin | livsmedelsverket | Saknas |
| 7ebb6b55-9698-4ef3-b698-fa98cb27fbc6 | Räka kokt | livsmedelsverket | Saknas |
| 35b09a63-4bd6-4d70-b66d-253464dfd434 | Rödbeta inlagd u. lag | livsmedelsverket | Saknas |
| d5ba0c84-f890-414c-a0ad-721775290eb4 | Rödspätta rå | livsmedelsverket | Saknas |
| 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | Salt m. jod | livsmedelsverket | Saknas |
| ad91d9a0-3608-428c-87e1-e1c26d38dca8 | Sej rå | livsmedelsverket | Saknas |
| 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | Senap svensk | livsmedelsverket | Saknas |
| 72e88021-93b5-4e51-8c82-b6438c774991 | Sill inlagd u. lag | livsmedelsverket | Saknas |
| afd64aff-d738-460d-b772-b6813705685b | Sill rå | livsmedelsverket | Saknas |
| aa7ac4f3-250e-4019-88ba-74bb7946bbab | Smör fett 80% | livsmedelsverket | Saknas |
| fd50a8d2-7880-4899-8f23-e3d4b8098941 | Socker | livsmedelsverket | Saknas |
| 8ae42c06-5586-47a1-ba2b-09b98cc730f1 | Sojasås shoyu | livsmedelsverket | Saknas |
| 963b95f5-bb4d-4ed0-9c6c-e73d3714ba28 | Spenat frysvara | livsmedelsverket | Saknas |
| 18d5d850-2373-4f4e-b120-7e2b38ce8728 | Ströbröd malt hårt bröd fullkorn vete råg socker fibrer ca 5% | livsmedelsverket | Saknas |
| 24e8e570-7cc4-4442-94e9-7aa9a3e9c0e5 | Tomat | viktio | Saknas |
| d3408a97-28e5-41da-be3f-3789bf286f62 | Tomat krossad konserv. m. lag | livsmedelsverket | Saknas |
| 20d9b60d-98c9-42de-a143-929bfdec4730 | Tomatpuré konc. konserv. | livsmedelsverket | Saknas |
| 719e8ed4-ed5b-4712-bd70-9958e3a2cbea | Tonfisk i vatten konserv. avrunnen | livsmedelsverket | Saknas |
| 18cef8c5-baa9-4935-ae5a-1017e092dc7f | Torsk rå | livsmedelsverket | Saknas |
| 0682df0a-ee69-4f02-8699-36822602efd9 | Valnötter | viktio | Saknas |
| b1438bd9-3508-4038-9862-b6f96b00ec96 | Vetemjöl | livsmedelsverket | Saknas |
| 79d7bb67-5fe7-4dd2-8730-b3134f650745 | Vetemjöl fullkorn grahamsmjöl | livsmedelsverket | Saknas |
| 0084cdc0-b1e0-4416-bf32-1496dde3721b | Vinäger ättiksyra 7% | livsmedelsverket | Saknas |
| f53f42e6-1614-4678-b449-d5d3c5cc96c1 | Vispgrädde fett 40% | livsmedelsverket | Saknas |
| 8e908ea0-e2fb-4fb3-b9f9-a291e516efa5 | Vit choklad | livsmedelsverket | Saknas |
| 27843cbb-d277-42fe-92d8-e93a42292983 | Vitkål | livsmedelsverket | Saknas |
| cf759aef-478e-4319-a9dc-9b2288be3b8e | Vitlök | viktio | Saknas |
| 2b582338-75ca-4b66-8740-827a6f3c98cb | Yoghurt naturell fett 3% berikad | livsmedelsverket | Saknas |
| d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | Ägg rått | livsmedelsverket | Saknas |
| 87b904a6-d202-4667-8a75-ee4d503ea78e | Äggula rå | livsmedelsverket | Saknas |
| 0b40772e-a263-4368-98c3-455131734a90 | Äpple m. skal | livsmedelsverket | Saknas |
| c91a996b-68f3-46fe-911a-a358b931deb0 | Öl lättöl vol. % 2,3 | livsmedelsverket | Saknas |

### Matchning per råtext

| Råtext | Valt katalog-ID | Matchad vikt g | Säkerhet |
|---|---|---:|---|
| 1 g lagerblad | Avsiktligt ignorerad | 0 | high |
| 1 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 1 | high |
| 1 g svartpeppar | Avsiktligt ignorerad | 0 | high |
| 10 g bakpulver | Avsiktligt ignorerad | 0 | high |
| 10 g köttbuljong | Avsiktligt ignorerad | 0 | high |
| 10 g Persilja blad | f6befb87-739b-41ea-ab3a-918e7943b789 | 10 | high |
| 10 g Rapsolja | a44d2966-5fca-4064-83e7-a77f7ec17544 | 10 | high |
| 10 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 10 | high |
| 10 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 10 | high |
| 10 g Sojasås shoyu | 8ae42c06-5586-47a1-ba2b-09b98cc730f1 | 10 | high |
| 10 g vaniljsocker | Avsiktligt ignorerad | 0 | high |
| 10 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 10 | high |
| 10 g Vitlök | cf759aef-478e-4319-a9dc-9b2288be3b8e | 10 | high |
| 100 g Bakchoklad mörk | cd03a17c-7b93-452c-a7d3-62520892b704 | 100 | high |
| 100 g Gurka inlagd | f5573701-835e-42c5-b65d-6cbced2f0848 | 100 | high |
| 100 g Hallonsylt | 4e2d1886-a3fc-4b5b-bf77-293723a263f8 | 100 | high |
| 100 g Havregryn fullkorn | 91054592-cba5-4728-87f4-b037d60a891b | 100 | high |
| 100 g Hårt bröd fullkorn råg fibrer ca 16% typ sport | b92d56c0-d36e-4571-8d9f-955f5ef280c7 | 100 | medium |
| 100 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 100 | high |
| 100 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 100 | high |
| 100 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 100 | high |
| 100 g Ost hårdost fett 28% | 24b46759-989e-4761-b212-d4e96f88bfb0 | 100 | high |
| 100 g Ris grötris rundkornigt okokt | e8b56506-79ff-496c-8ac4-adbd8263b019 | 100 | high |
| 100 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 100 | high |
| 100 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 100 | high |
| 100 g Ströbröd malt hårt bröd fullkorn vete råg socker fibrer ca 5% | 18d5d850-2373-4f4e-b120-7e2b38ce8728 | 100 | medium |
| 100 g vatten | Avsiktligt ignorerad | 0 | high |
| 100 g Vispgrädde fett 40% | f53f42e6-1614-4678-b449-d5d3c5cc96c1 | 100 | high |
| 100 g Yoghurt naturell fett 3% berikad | 2b582338-75ca-4b66-8740-827a6f3c98cb | 100 | high |
| 1000 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 1000 | high |
| 1000 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 1000 | high |
| 110 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 110 | high |
| 1100 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 1100 | high |
| 12 g bakpulver | Avsiktligt ignorerad | 0 | high |
| 12 g bikarbonat | Avsiktligt ignorerad | 0 | high |
| 12 g dill | Avsiktligt ignorerad | 0 | high |
| 12 g Gelatinblad el. gelatinpulver | 24f217ad-076d-4afe-854e-7c9ab59d3a86 | 12 | high |
| 12 g gräslök | Avsiktligt ignorerad | 0 | high |
| 12 g Vitlök | cf759aef-478e-4319-a9dc-9b2288be3b8e | 12 | high |
| 120 g Gris bacon rå | 3209625f-2a16-4b4b-b5f2-38b132e0ec84 | 120 | high |
| 120 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 120 | high |
| 120 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 120 | high |
| 120 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 120 | high |
| 120 g Ost hårdost fett 28% | 24b46759-989e-4761-b212-d4e96f88bfb0 | 120 | high |
| 120 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 120 | high |
| 120 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 120 | high |
| 120 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 120 | high |
| 1200 g vatten | Avsiktligt ignorerad | 0 | high |
| 1400 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 1400 | high |
| 15 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 15 | high |
| 15 g dill | Avsiktligt ignorerad | 0 | high |
| 15 g grönsaksbuljong | Avsiktligt ignorerad | 0 | high |
| 15 g kycklingbuljong | Avsiktligt ignorerad | 0 | high |
| 15 g köttbuljong | Avsiktligt ignorerad | 0 | high |
| 15 g Persilja blad | f6befb87-739b-41ea-ab3a-918e7943b789 | 15 | high |
| 15 g Rapsolja | a44d2966-5fca-4064-83e7-a77f7ec17544 | 15 | high |
| 15 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 15 | high |
| 15 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 15 | high |
| 15 g Vitlök | cf759aef-478e-4319-a9dc-9b2288be3b8e | 15 | high |
| 150 g Crème fraiche fett 34% | 8ca58ac1-90a2-4180-a05d-d383148444b4 | 150 | high |
| 150 g Gris bacon rå | 3209625f-2a16-4b4b-b5f2-38b132e0ec84 | 150 | high |
| 150 g Havregryn fullkorn | 91054592-cba5-4728-87f4-b037d60a891b | 150 | high |
| 150 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 150 | high |
| 150 g Lättmjölk fett 0,5% berikad | 56123e98-d8f6-459e-a9d4-3cb5c3c634fb | 150 | high |
| 150 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 150 | high |
| 150 g Majskorn konserv. u. lag | 0c5b293b-73ac-48eb-8ea8-fff9fbe07a73 | 150 | high |
| 150 g Mini fraiche fett 5% | 92a1ac76-4a23-42af-ae48-970787477d47 | 150 | high |
| 150 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 150 | high |
| 150 g Ost hårdost fett 28% | 24b46759-989e-4761-b212-d4e96f88bfb0 | 150 | high |
| 150 g Ost mozzarella fett 18% | d8b8b0be-92b6-405a-89ec-9cc90a747ae1 | 150 | high |
| 150 g Palsternacka | b4fcb6ab-73ab-4870-855d-96f31516f799 | 150 | high |
| 150 g Purjolök | 06012b00-73be-4789-a37a-998878ef3f11 | 150 | high |
| 150 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 150 | high |
| 150 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 150 | high |
| 150 g vatten | Avsiktligt ignorerad | 0 | high |
| 150 g Vispgrädde fett 40% | f53f42e6-1614-4678-b449-d5d3c5cc96c1 | 150 | high |
| 150 g Vit choklad | 8e908ea0-e2fb-4fb3-b9f9-a291e516efa5 | 150 | high |
| 1500 g vatten | Avsiktligt ignorerad | 0 | high |
| 160 g Bakchoklad mörk | cd03a17c-7b93-452c-a7d3-62520892b704 | 160 | high |
| 160 g Havregryn fullkorn | 91054592-cba5-4728-87f4-b037d60a891b | 160 | high |
| 160 g Pasta okokt | 0df4bf3d-0a4b-4847-bb39-ada870206e8d | 160 | high |
| 160 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 160 | high |
| 165 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 165 | high |
| 180 g Blåbär | 92ccca6b-2a50-464e-9528-1f9cf6436633 | 180 | high |
| 180 g Gurka | fd62a1a1-f86a-456c-beb9-4a04646b9f4e | 180 | high |
| 180 g Gurka inlagd | f5573701-835e-42c5-b65d-6cbced2f0848 | 180 | high |
| 180 g Hallon | 29a9cc57-7807-4bf7-9cf8-c26b0513369d | 180 | high |
| 180 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 180 | high |
| 180 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 180 | high |
| 2 g dragon | Avsiktligt ignorerad | 0 | high |
| 2 g kanel | Avsiktligt ignorerad | 0 | high |
| 2 g kryddpeppar | Avsiktligt ignorerad | 0 | high |
| 2 g oregano | Avsiktligt ignorerad | 0 | high |
| 2 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 2 | high |
| 2 g timjan | Avsiktligt ignorerad | 0 | high |
| 20 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 20 | high |
| 20 g kycklingbuljong | Avsiktligt ignorerad | 0 | high |
| 20 g köttbuljong | Avsiktligt ignorerad | 0 | high |
| 20 g Pepparrot | 1e2348e7-2490-4344-8c58-c16101bf561e | 20 | high |
| 20 g Persilja blad | f6befb87-739b-41ea-ab3a-918e7943b789 | 20 | high |
| 20 g Potatismjöl | b5d9c7fe-d2e1-4847-8c35-f80a644fb12f | 20 | high |
| 20 g Rapsolja | a44d2966-5fca-4064-83e7-a77f7ec17544 | 20 | high |
| 20 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 20 | high |
| 20 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 20 | high |
| 20 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 20 | high |
| 20 g Vinäger ättiksyra 7% | 0084cdc0-b1e0-4416-bf32-1496dde3721b | 20 | high |
| 20 g Vitlök | cf759aef-478e-4319-a9dc-9b2288be3b8e | 20 | high |
| 200 g Bröd fullkorn råg fibrer ca 7% | 80f284e6-3e8d-48da-b179-c610b8fdf211 | 200 | medium |
| 200 g Crème fraiche fett 34% | 8ca58ac1-90a2-4180-a05d-d383148444b4 | 200 | high |
| 200 g Gris bacon rå | 3209625f-2a16-4b4b-b5f2-38b132e0ec84 | 200 | high |
| 200 g Gräddfil fett 12% | dab72d55-5036-4b09-875a-8ca3f1547361 | 200 | high |
| 200 g Gurka | fd62a1a1-f86a-456c-beb9-4a04646b9f4e | 200 | high |
| 200 g Hallon | 29a9cc57-7807-4bf7-9cf8-c26b0513369d | 200 | high |
| 200 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 200 | high |
| 200 g Kokosflingor | 4aebe1b9-b3bf-48a6-83f2-2ddb1b776c52 | 200 | high |
| 200 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 200 | high |
| 200 g Majskorn konserv. u. lag | 0c5b293b-73ac-48eb-8ea8-fff9fbe07a73 | 200 | high |
| 200 g Mini fraiche fett 5% | 92a1ac76-4a23-42af-ae48-970787477d47 | 200 | high |
| 200 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 200 | high |
| 200 g Purjolök | 06012b00-73be-4789-a37a-998878ef3f11 | 200 | high |
| 200 g Rödbeta inlagd u. lag | 35b09a63-4bd6-4d70-b66d-253464dfd434 | 200 | high |
| 200 g vatten | Avsiktligt ignorerad | 0 | high |
| 200 g Vetemjöl fullkorn grahamsmjöl | 79d7bb67-5fe7-4dd2-8730-b3134f650745 | 200 | high |
| 200 g Vispgrädde fett 40% | f53f42e6-1614-4678-b449-d5d3c5cc96c1 | 200 | high |
| 200 g Yoghurt naturell fett 3% berikad | 2b582338-75ca-4b66-8740-827a6f3c98cb | 200 | high |
| 200 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 200 | high |
| 210 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 210 | high |
| 220 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 220 | high |
| 220 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 220 | high |
| 220 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 220 | high |
| 220 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 220 | high |
| 240 g Bröd fullkorn råg fibrer ca 7% | 80f284e6-3e8d-48da-b179-c610b8fdf211 | 240 | medium |
| 240 g Bröd vitt mjukt m. mjölk fibrer ca 4% typ tunnbröd | f16bfe30-6f25-40f4-81b3-bd7bfc8758e7 | 240 | medium |
| 240 g Nudlar äggnudlar okokta | b4ae7c36-fedf-4f18-b0eb-303cf3550a83 | 240 | high |
| 240 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 240 | high |
| 25 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 25 | high |
| 25 g Honung | 2093b82c-c424-4981-bdf0-f12b1a6c9aad | 25 | high |
| 25 g jäst | Avsiktligt ignorerad | 0 | high |
| 25 g Pepparrot | 1e2348e7-2490-4344-8c58-c16101bf561e | 25 | high |
| 25 g Rapsolja | a44d2966-5fca-4064-83e7-a77f7ec17544 | 25 | high |
| 25 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 25 | high |
| 25 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 25 | high |
| 25 g Sojasås shoyu | 8ae42c06-5586-47a1-ba2b-09b98cc730f1 | 25 | high |
| 25 g Tomatpuré konc. konserv. | 20d9b60d-98c9-42de-a143-929bfdec4730 | 25 | high |
| 25 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 25 | high |
| 25 g Vinäger ättiksyra 7% | 0084cdc0-b1e0-4416-bf32-1496dde3721b | 25 | high |
| 250 g Banan | 6592079f-3700-4ced-906a-b8c193fee678 | 250 | high |
| 250 g Gris skinka rökt fett 6% | f10231c5-0531-4df7-b495-b6e4e1f67b70 | 250 | high |
| 250 g Gröna ärtor frysvara | 25298fc7-9dd2-40ab-af0d-99cbc34bb6d3 | 250 | high |
| 250 g Gurka | fd62a1a1-f86a-456c-beb9-4a04646b9f4e | 250 | high |
| 250 g Hallon | 29a9cc57-7807-4bf7-9cf8-c26b0513369d | 250 | high |
| 250 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 250 | high |
| 250 g Majskorn konserv. u. lag | 0c5b293b-73ac-48eb-8ea8-fff9fbe07a73 | 250 | high |
| 250 g Morot | 364e0adb-dfc1-4b13-8ca8-55b34a5b42bd | 250 | high |
| 250 g Paprika röd | 1f0991fb-ab06-4851-8b19-4dc3636c0ecb | 250 | high |
| 250 g Purjolök | 06012b00-73be-4789-a37a-998878ef3f11 | 250 | high |
| 250 g Räka kokt | 7ebb6b55-9698-4ef3-b698-fa98cb27fbc6 | 250 | high |
| 250 g Tomat | 24e8e570-7cc4-4442-94e9-7aa9a3e9c0e5 | 250 | high |
| 250 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 250 | high |
| 250 g vatten | Avsiktligt ignorerad | 0 | high |
| 250 g Yoghurt naturell fett 3% berikad | 2b582338-75ca-4b66-8740-827a6f3c98cb | 250 | high |
| 280 g Bröd fullkorn råg fibrer ca 7% | 80f284e6-3e8d-48da-b179-c610b8fdf211 | 280 | medium |
| 280 g Bröd vitt fibrer ca 5% typ formfranska | 625e61e7-0d17-48d2-9c31-432e446a87ab | 280 | medium |
| 280 g Hamburgerbröd | 51b49ef4-d7f6-4533-89c0-2ae86d31838b | 280 | high |
| 280 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 280 | high |
| 280 g Pasta okokt | 0df4bf3d-0a4b-4847-bb39-ada870206e8d | 280 | high |
| 280 g Ris basmati okokt | 3c1deb81-e41f-4ad7-bddf-bb846dfb4e01 | 280 | high |
| 3 g curry | Avsiktligt ignorerad | 0 | high |
| 3 g dragon | Avsiktligt ignorerad | 0 | high |
| 3 g kanel | Avsiktligt ignorerad | 0 | high |
| 3 g oregano | Avsiktligt ignorerad | 0 | high |
| 3 g paprikapulver | Avsiktligt ignorerad | 0 | high |
| 3 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 3 | high |
| 3 g svartpeppar | Avsiktligt ignorerad | 0 | high |
| 30 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 30 | high |
| 30 g Kakaopulver fett 20-22% | 39f93ec1-6d2b-4a75-99f4-deae5e9198df | 30 | high |
| 30 g Majonnäs fett 80% | 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | 30 | high |
| 30 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 30 | high |
| 30 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 30 | high |
| 30 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 30 | high |
| 30 g Ströbröd malt hårt bröd fullkorn vete råg socker fibrer ca 5% | 18d5d850-2373-4f4e-b120-7e2b38ce8728 | 30 | medium |
| 30 g Tomatpuré konc. konserv. | 20d9b60d-98c9-42de-a143-929bfdec4730 | 30 | high |
| 30 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 30 | high |
| 300 g Banan | 6592079f-3700-4ced-906a-b8c193fee678 | 300 | high |
| 300 g Blåbär | 92ccca6b-2a50-464e-9528-1f9cf6436633 | 300 | high |
| 300 g Broccoli | f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | 300 | high |
| 300 g Gris skinka rökt fett 6% | f10231c5-0531-4df7-b495-b6e4e1f67b70 | 300 | high |
| 300 g Gröna ärtor frysvara | 25298fc7-9dd2-40ab-af0d-99cbc34bb6d3 | 300 | high |
| 300 g Hallon | 29a9cc57-7807-4bf7-9cf8-c26b0513369d | 300 | high |
| 300 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 300 | high |
| 300 g Majskorn konserv. u. lag | 0c5b293b-73ac-48eb-8ea8-fff9fbe07a73 | 300 | high |
| 300 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 300 | high |
| 300 g Morot | 364e0adb-dfc1-4b13-8ca8-55b34a5b42bd | 300 | high |
| 300 g Paprika röd | 1f0991fb-ab06-4851-8b19-4dc3636c0ecb | 300 | high |
| 300 g Pasta okokt | 0df4bf3d-0a4b-4847-bb39-ada870206e8d | 300 | high |
| 300 g Purjolök | 06012b00-73be-4789-a37a-998878ef3f11 | 300 | high |
| 300 g Päron | 0eb45223-d178-4c58-9059-b4149ffb269a | 300 | high |
| 300 g Spenat frysvara | 963b95f5-bb4d-4ed0-9c6c-e73d3714ba28 | 300 | high |
| 300 g Tomat | 24e8e570-7cc4-4442-94e9-7aa9a3e9c0e5 | 300 | high |
| 300 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 300 | high |
| 300 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 300 | high |
| 320 g Bröd fullkorn råg fibrer ca 7% | 80f284e6-3e8d-48da-b179-c610b8fdf211 | 320 | medium |
| 320 g Pasta okokt | 0df4bf3d-0a4b-4847-bb39-ada870206e8d | 320 | high |
| 330 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 330 | high |
| 330 g Öl lättöl vol. % 2,3 | c91a996b-68f3-46fe-911a-a358b931deb0 | 330 | high |
| 35 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 35 | high |
| 35 g Honung | 2093b82c-c424-4981-bdf0-f12b1a6c9aad | 35 | high |
| 35 g Majonnäs fett 80% | 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | 35 | high |
| 35 g Majsstärkelse | a828ab1a-d5f1-448a-bf18-826efa3e7b43 | 35 | high |
| 35 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 35 | high |
| 35 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 35 | high |
| 35 g Tomatpuré konc. konserv. | 20d9b60d-98c9-42de-a143-929bfdec4730 | 35 | high |
| 350 g Champinjon | b48ad5f4-5454-4539-a901-0d439b7211aa | 350 | high |
| 350 g Gris skinka rökt fett 6% | f10231c5-0531-4df7-b495-b6e4e1f67b70 | 350 | high |
| 350 g Gröna ärtor frysvara | 25298fc7-9dd2-40ab-af0d-99cbc34bb6d3 | 350 | high |
| 350 g Lättmjölk fett 0,5% berikad | 56123e98-d8f6-459e-a9d4-3cb5c3c634fb | 350 | high |
| 350 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 350 | high |
| 350 g Tomat | 24e8e570-7cc4-4442-94e9-7aa9a3e9c0e5 | 350 | high |
| 350 g Vispgrädde fett 40% | f53f42e6-1614-4678-b449-d5d3c5cc96c1 | 350 | high |
| 350 g Vitkål | 27843cbb-d277-42fe-92d8-e93a42292983 | 350 | high |
| 350 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 350 | high |
| 360 g Banan | 6592079f-3700-4ced-906a-b8c193fee678 | 360 | high |
| 4 g curry | Avsiktligt ignorerad | 0 | high |
| 4 g paprikapulver | Avsiktligt ignorerad | 0 | high |
| 4 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 4 | high |
| 40 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 40 | high |
| 40 g Majonnäs fett 80% | 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | 40 | high |
| 40 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 40 | high |
| 40 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 40 | high |
| 40 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 40 | high |
| 40 g Ströbröd malt hårt bröd fullkorn vete råg socker fibrer ca 5% | 18d5d850-2373-4f4e-b120-7e2b38ce8728 | 40 | medium |
| 40 g Tomatpuré konc. konserv. | 20d9b60d-98c9-42de-a143-929bfdec4730 | 40 | high |
| 40 g Valnötter | 0682df0a-ee69-4f02-8699-36822602efd9 | 40 | high |
| 40 g vatten | Avsiktligt ignorerad | 0 | high |
| 400 g Champinjon | b48ad5f4-5454-4539-a901-0d439b7211aa | 400 | high |
| 400 g Gris skinka rökt fett 6% | f10231c5-0531-4df7-b495-b6e4e1f67b70 | 400 | high |
| 400 g Lättmjölk fett 0,5% berikad | 56123e98-d8f6-459e-a9d4-3cb5c3c634fb | 400 | high |
| 400 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 400 | high |
| 400 g Morot | 364e0adb-dfc1-4b13-8ca8-55b34a5b42bd | 400 | high |
| 400 g Paprika röd | 1f0991fb-ab06-4851-8b19-4dc3636c0ecb | 400 | high |
| 400 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 400 | high |
| 400 g Sill inlagd u. lag | 72e88021-93b5-4e51-8c82-b6438c774991 | 400 | high |
| 400 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 400 | high |
| 400 g Tonfisk i vatten konserv. avrunnen | 719e8ed4-ed5b-4712-bd70-9958e3a2cbea | 400 | high |
| 400 g vatten | Avsiktligt ignorerad | 0 | high |
| 400 g Vispgrädde fett 40% | f53f42e6-1614-4678-b449-d5d3c5cc96c1 | 400 | high |
| 400 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 400 | high |
| 440 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 440 | high |
| 45 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 45 | high |
| 45 g Majonnäs fett 80% | 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | 45 | high |
| 45 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 45 | high |
| 45 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 45 | high |
| 450 g Broccoli | f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | 450 | high |
| 450 g Gris kassler kotlettrad rökt | 273c8fd7-4cbb-4011-8add-f3e4382b4fc8 | 450 | high |
| 450 g Gris skinka rökt fett 6% | f10231c5-0531-4df7-b495-b6e4e1f67b70 | 450 | high |
| 450 g Korv varmkorv kött 51-54% | 9b28fd57-131e-4b6f-8a11-bb28f6b39ebe | 450 | high |
| 450 g Kyckling bröstfilé rå u. skinn | 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | 450 | high |
| 450 g Lax odlad Norge fjordlax rå | 61685b85-1dc7-4482-8a7e-08629b5297a0 | 450 | high |
| 450 g Lättmjölk fett 0,5% berikad | 56123e98-d8f6-459e-a9d4-3cb5c3c634fb | 450 | high |
| 450 g Makrill filé i tomatsås konserv. | 33477465-67f1-4f82-ae52-42b7de75b9b9 | 450 | high |
| 450 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 450 | high |
| 450 g Räka kokt | 7ebb6b55-9698-4ef3-b698-fa98cb27fbc6 | 450 | high |
| 5 g bakpulver | Avsiktligt ignorerad | 0 | high |
| 5 g kanel | Avsiktligt ignorerad | 0 | high |
| 5 g paprikapulver | Avsiktligt ignorerad | 0 | high |
| 5 g Rapsolja | a44d2966-5fca-4064-83e7-a77f7ec17544 | 5 | high |
| 5 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 5 | high |
| 5 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 5 | high |
| 5 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 5 | high |
| 5 g vaniljsocker | Avsiktligt ignorerad | 0 | high |
| 50 g Kaffe bryggt | ea1909a5-d080-47b1-bae5-3f88c4501ca3 | 50 | high |
| 50 g Lök röd | bc983f01-4887-423f-bcc3-e2d63272376a | 50 | high |
| 50 g Majonnäs fett 80% | 208a9505-3ef1-4cc1-9a88-bb29aeb1bd9b | 50 | high |
| 50 g Ost hårdost fett 17% | 96a741e8-0edd-44ad-9de9-fec626ab632d | 50 | high |
| 50 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 50 | high |
| 50 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 50 | high |
| 50 g vatten | Avsiktligt ignorerad | 0 | high |
| 50 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 50 | high |
| 500 g Broccoli | f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | 500 | high |
| 500 g Gris kassler kotlettrad rökt | 273c8fd7-4cbb-4011-8add-f3e4382b4fc8 | 500 | high |
| 500 g Korv falukorv kött 58% | 3846e517-c19b-40da-b357-89642c4c2e45 | 500 | high |
| 500 g Korv prinskorv kött 61% | dd0b94d0-62f4-4440-8e56-7f77ae3dc942 | 500 | high |
| 500 g Kyckling bröstfilé rå u. skinn | 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | 500 | high |
| 500 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 500 | high |
| 500 g Nöt färs rå fett 10% | 0970ae95-7afb-4e25-abee-6b598c0dc30c | 500 | high |
| 500 g Nöt innanlår rå | 5032d96a-aa5c-4e21-9b62-38562f247e1c | 500 | high |
| 500 g Nöt rostbiff tillagad ugnsrostad u. salt | 901cf7eb-4921-41b4-8a49-cc4ae00e12ed | 500 | high |
| 500 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 500 | high |
| 54 g Äggula rå | 87b904a6-d202-4667-8a75-ee4d503ea78e | 54 | high |
| 55 g Ägg rått | d1cc2b94-dffd-4d20-a1dc-3ab0dd4c6063 | 55 | high |
| 550 g Gris kassler kotlettrad rökt | 273c8fd7-4cbb-4011-8add-f3e4382b4fc8 | 550 | high |
| 550 g Korv varmkorv kött 51-54% | 9b28fd57-131e-4b6f-8a11-bb28f6b39ebe | 550 | high |
| 550 g Kyckling bröstfilé rå u. skinn | 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | 550 | high |
| 6 g Gelatinblad el. gelatinpulver | 24f217ad-076d-4afe-854e-7c9ab59d3a86 | 6 | high |
| 6 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 6 | high |
| 60 g Citronjuice färskpressad | 3bfae79a-f283-45e6-b537-de02134451de | 60 | high |
| 60 g Havregryn fullkorn | 91054592-cba5-4728-87f4-b037d60a891b | 60 | high |
| 60 g Lök röd | bc983f01-4887-423f-bcc3-e2d63272376a | 60 | high |
| 60 g Påläggskaviar original | 044af127-5892-4811-97e2-36299d997d2a | 60 | high |
| 60 g Senap svensk | 4c4f5444-82d4-4d26-8f40-37fafdb4bfbc | 60 | high |
| 60 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 60 | high |
| 60 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 60 | high |
| 60 g vatten | Avsiktligt ignorerad | 0 | high |
| 600 g Broccoli | f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | 600 | high |
| 600 g Champinjon | b48ad5f4-5454-4539-a901-0d439b7211aa | 600 | high |
| 600 g Filmjölk fett 3% berikad | 6d72958f-33ab-44a0-92fd-9280c1a0223a | 600 | high |
| 600 g Färskost cottage cheese naturell fett 4% | 0852d66a-f042-4d82-bbe9-3b89e09a0d17 | 600 | high |
| 600 g Gris fläskfilé rå | 93b16237-5fd1-4899-906e-adbdd4d76a17 | 600 | high |
| 600 g Gris skinka innanlår rå | 0cd68565-2f09-4213-b439-cf701c88b53a | 600 | high |
| 600 g Korv falukorv kött 58% | 3846e517-c19b-40da-b357-89642c4c2e45 | 600 | high |
| 600 g Korv frukostkorv kokt fett 23% kött 52% | 447fe6a2-28b2-44b3-aa84-07cd664ddb90 | 600 | high |
| 600 g Kyckling bröstfilé rå u. skinn | 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | 600 | high |
| 600 g Lax odlad Norge fjordlax rå | 61685b85-1dc7-4482-8a7e-08629b5297a0 | 600 | high |
| 600 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 600 | high |
| 600 g Nöt färs rå fett 10% | 0970ae95-7afb-4e25-abee-6b598c0dc30c | 600 | high |
| 600 g Nöt innanlår rå | 5032d96a-aa5c-4e21-9b62-38562f247e1c | 600 | high |
| 600 g Nöt ryggbiff rå | de87fa1d-ce34-444b-ae66-e177ef8ddb82 | 600 | high |
| 600 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 600 | high |
| 600 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 600 | high |
| 600 g Torsk rå | 18cef8c5-baa9-4935-ae5a-1017e092dc7f | 600 | high |
| 600 g vatten | Avsiktligt ignorerad | 0 | high |
| 600 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 600 | high |
| 600 g Yoghurt naturell fett 3% berikad | 2b582338-75ca-4b66-8740-827a6f3c98cb | 600 | high |
| 650 g Gris fläskfilé rå | 93b16237-5fd1-4899-906e-adbdd4d76a17 | 650 | high |
| 650 g Gris fläskkotlett rå fettkant 2 mm | 36df8e91-edb6-485d-954d-9b3385630f27 | 650 | high |
| 650 g Kolja rå | a62b8359-7acd-4e97-926c-89e9c5db8cc0 | 650 | high |
| 650 g Kyckling bröstfilé rå u. skinn | 04a5a009-4550-4ddc-9ab8-cf81e391dd81 | 650 | high |
| 650 g Kyckling lår rå u. skinn | f39fe8f3-0eee-41d2-b8d3-f1a32da28a43 | 650 | high |
| 650 g Lax odlad Norge fjordlax rå | 61685b85-1dc7-4482-8a7e-08629b5297a0 | 650 | high |
| 650 g Nöt entrecôte rå | b9b8f49d-16ee-4b14-a7f5-c86a9c1d7152 | 650 | high |
| 650 g Nöt ryggbiff rå | de87fa1d-ce34-444b-ae66-e177ef8ddb82 | 650 | high |
| 650 g Rödspätta rå | d5ba0c84-f890-414c-a0ad-721775290eb4 | 650 | high |
| 650 g Sej rå | ad91d9a0-3608-428c-87e1-e1c26d38dca8 | 650 | high |
| 650 g Sill rå | afd64aff-d738-460d-b772-b6813705685b | 650 | high |
| 650 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 650 | high |
| 650 g Torsk rå | 18cef8c5-baa9-4935-ae5a-1017e092dc7f | 650 | high |
| 70 g Ost hårdost fett 17% | 96a741e8-0edd-44ad-9de9-fec626ab632d | 70 | high |
| 70 g Påläggskaviar original | 044af127-5892-4811-97e2-36299d997d2a | 70 | high |
| 70 g Socker | fd50a8d2-7880-4899-8f23-e3d4b8098941 | 70 | high |
| 70 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 70 | high |
| 700 g Blomkål | 548f4c12-ee1a-4809-8d2f-a8de7b05e97f | 700 | high |
| 700 g Broccoli | f891f1d0-94e1-4d3a-a56a-a307c5fcc21c | 700 | high |
| 700 g Kalv bog rå | 0e01da5b-6142-453d-9595-74739862409d | 700 | high |
| 700 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 700 | high |
| 700 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 700 | high |
| 700 g Päron | 0eb45223-d178-4c58-9059-b4149ffb269a | 700 | high |
| 700 g vatten | Avsiktligt ignorerad | 0 | high |
| 700 g Äpple m. skal | 0b40772e-a263-4368-98c3-455131734a90 | 700 | high |
| 75 g Ost hårdost fett 17% | 96a741e8-0edd-44ad-9de9-fec626ab632d | 75 | high |
| 750 g vatten | Avsiktligt ignorerad | 0 | high |
| 8 g kycklingbuljong | Avsiktligt ignorerad | 0 | high |
| 8 g köttbuljong | Avsiktligt ignorerad | 0 | high |
| 8 g Salt m. jod | 9c99e674-4c72-4fb8-8628-a3cca4bdae2d | 8 | high |
| 80 g Gris bacon rå mager | 7e8531ca-2fb4-4df6-a4c3-b6a7c461f4ff | 80 | high |
| 80 g Gurka inlagd | f5573701-835e-42c5-b65d-6cbced2f0848 | 80 | high |
| 80 g Havregryn fullkorn | 91054592-cba5-4728-87f4-b037d60a891b | 80 | high |
| 80 g Isbergssallat | 7f09528d-f1b4-4092-899e-ef0a0e41b90d | 80 | high |
| 80 g Ljus sirap | 8b57afe8-5b8d-4f8b-b254-97a9d1d46af6 | 80 | high |
| 80 g Lök gul | c9678ae7-db2c-46dc-8982-21d747de91c6 | 80 | high |
| 80 g Lök röd | bc983f01-4887-423f-bcc3-e2d63272376a | 80 | high |
| 80 g Mjölk fett 3% berikad | b40797ad-9f2b-4b4e-bd9c-b205ba3a41a2 | 80 | high |
| 80 g Ost hårdost fett 17% | 96a741e8-0edd-44ad-9de9-fec626ab632d | 80 | high |
| 80 g Ost hårdost fett 28% | 24b46759-989e-4761-b212-d4e96f88bfb0 | 80 | high |
| 80 g Russin | 908c1b27-cf79-4471-b32b-c9e8a0b8a1b1 | 80 | high |
| 80 g Yoghurt naturell fett 3% berikad | 2b582338-75ca-4b66-8740-827a6f3c98cb | 80 | high |
| 800 g Kyckling ben rå m. skinn | 7c349421-b14c-48ec-96f0-0392a408ad6a | 800 | high |
| 800 g Nöt högrev rå fett bortskuret | 4bac7d7f-1fbc-4652-88be-2cc21917108b | 800 | high |
| 800 g Nöt rostbiff rå | 60c05926-0c23-4a78-924d-f436140cca0a | 800 | high |
| 800 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 800 | high |
| 800 g Tomat krossad konserv. m. lag | d3408a97-28e5-41da-be3f-3789bf286f62 | 800 | high |
| 800 g vatten | Avsiktligt ignorerad | 0 | high |
| 850 g Kyckling kött rå m. skinn | add41152-0f77-4cfc-89f1-63621e70b397 | 850 | high |
| 90 g Mannagryn | d37580cb-f956-4d9b-abae-d533c7a03b85 | 90 | high |
| 90 g Smör fett 80% | aa7ac4f3-250e-4019-88ba-74bb7946bbab | 90 | high |
| 90 g Vetemjöl | b1438bd9-3508-4038-9862-b6f96b00ec96 | 90 | high |
| 900 g Potatis rå | bbc9bd3f-d6c7-4397-8ab9-971fa026efc6 | 900 | high |
| 900 g vatten | Avsiktligt ignorerad | 0 | high |

## Fortsättning, planerat men inte påbörjat

Inga ytterligare recept återstår inom denna leverans om 150 grundrecept. Import, migration och publicering görs av v8-c/Claude efter granskning.

## Driftsättning och kvarvarande verifiering

Ingen migration ingår. v8-c/Claude behöver lägga in dessa v8-filer i importflödet, skapa/granska sin migration och ladda upp bilderna till media/recipes innan publicering. Det befintliga receptschemat kräver nr; v8-importen måste uttryckligen hantera att det fältet saknas. Det gamla author/compute/migration-flödet läser fortfarande den fasta listan dishes.json och tar inte med v8 automatiskt. Kör inte author som ett v8-importsteg. Inga produktionsdata har skrivits.

Bildprompter och visuell granskning dokumenteras nedan. Tekniskt godkänd bild i tabellen betyder enbart filformat, dimensioner och storlek. Provlagning, verkligt svinn, appimport och publicering är inte verifierade av denna kontroll.

<!-- IMAGE_PROMPTS -->

## Bilder, prompter och visuell granskning

Samtliga nedanstående bilder är genererade med det inbyggda bildverktyget, därefter nedsamplade till 1024 × 1024 och kodade som WebP. Varje slutlig WebP har granskats visuellt på kontaktblad: rätt maträtt, föreskriven tallrik/bord, ingen text, logga eller hand. Utkast med avvikelser i bildstil eller ingredienser har ersatts före leverans.

| Slug | Visuell granskning | Använd slutlig prompt |
|---|---|---|
| spaghetti-kottfarssas-klassisk | Godkänd | Use case: photorealistic-natural. Generate a square 1024x1024 editorial food photograph for a Swedish recipe library: ordinary Swedish spaghetti with minced beef and tomato sauce (spaghetti med köttfärssås). A normal single serving of pale spaghetti topped with thick reddish brown finely crumbled beef sauce containing softened finely chopped onion and crushed tomatoes, no carrots, no celery, no other vegetables, no cheese garnish. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. |
| lovbiff-pressad-potatis-pepparrot | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish lövbiff: two very thin flash-fried beef minute steaks folded slightly, beside a fluffy mound of pressed boiled potatoes in delicate potato strands and a spoonful of thick pale horseradish cream. No vegetables or garnish. |
| lovbiff-tunnbrod-senapskram | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish soft thin flatbread wrap filled with strips of browned minute steak, crisp iceberg lettuce, sliced tomato, thin red onion and pale mustard yoghurt dressing. One wrap sliced diagonally in half to show the filling. |
| plankstek-vardag-bearnaise | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish everyday plankstek served in a matte dark charcoal oval ovenproof ceramic dish instead of a wooden plank. Browned beef steak in center, border of golden ridged piped mashed potato, two roasted tomato halves, small pool of creamy pale yellow bearnaise with tarragon flecks beside steak. Correct three components, no extra vegetables. |
| entrecote-vitlokssmor-rostad-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pan-seared ribeye steak, well browned and juicy, topped with one round pat of pale garlic and parsley butter starting to melt, beside golden roasted cubed potatoes. No bearnaise sauce or other garnish. |
| ryggbiff-loksky-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pan-fried striploin steak, brown crust, topped with soft golden-brown onion slices in light brown onion gravy, beside peeled boiled potatoes. No parsley or garnish. |
| rostbiff-kramig-potatissallad | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Thin slices of home-roasted beef with gently pink centers, fanned beside creamy potato salad made of boiled potato chunks, tiny red onion pieces, chopped pickled cucumber and creamy pale mustard dressing. |
| skinkschnitzel-artor-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One Swedish pork schnitzel, thin broad piece of meat with crisp golden breadcrumb crust, beside peeled boiled potatoes and bright green peas. No sauce or garnish. |
| flaskkotlett-senapssas-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: A Swedish pan-fried boneless pork chop partly covered with creamy pale tan mustard sauce, beside peeled boiled potatoes. No parsley or garnish. |
| flaskfile-paprikasas-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish sliced pork tenderloin in creamy orange-red paprika sauce with red bell pepper chunks and onion, spooned over plain tagliatelle pasta. |
| flaskfile-apple-timjan-ris | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pork tenderloin medallions in pale creamy mustard and thyme sauce with visible golden apple wedges and onion, beside a mound of fluffy white basmati rice. |
| kassler-broccoligratang-ris | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish smoked pork kassler and broccoli gratin. Thick pink smoked pork strips and green broccoli in pale cheesy bechamel, lightly golden melted cheese top. One serving of gratin beside white rice. |
| falukorv-potatisplat-paprika | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish sheet-pan dinner of browned thick falukorv half-moon slices, crispy roasted cubed potatoes, roasted red bell pepper chunks and soft onion wedges, small dollop of pale mustard yoghurt. |
| snabb-korvpasta-tomat | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish quick sausage pasta: penne in thick red tomato and onion sauce with plentiful browned small hot-dog sausage rounds, tiny dried oregano flecks, no cheese. |
| kottfars-ostfyllda-biffar-mos | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cheese-stuffed ground beef patties, two browned thick oval patties with one split to reveal melted yellow cheese in center, beside creamy mashed potatoes. No gravy. |
| hogrevsgryta-lattol-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish long-simmered chuck beef stew with substantial tender brown beef cubes, carrot rounds and soft onion in brown beer gravy, beside peeled whole boiled potatoes. |
| cheeseburgare-lok-senapsdressing | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One Swedish cheeseburger in golden hamburger bun, browned beef patty, melting yellow cheese, soft golden fried onions, iceberg lettuce, pickle and pale mustard dressing visible under a slightly tilted top bun. No fries or props. |
| kyckling-senapsgratang-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken and potato gratin. Golden lightly blistered cheese topping over creamy mustard sauce with chunky chicken breast and visible sliced potatoes in an individual matte dark charcoal ceramic gratin dish. Whole dish visible, no other food. |
| kycklinglarfile-citron-ris | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Roasted boneless skinless chicken thigh fillets glazed with lemon juice and oregano, lightly browned, beside fluffy white basmati rice and a spoonful of white garlic yoghurt. |
| hel-kyckling-apple-graddsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One plated serving of carved roast chicken with golden skin: one leg and slices of breast, beside peeled boiled potatoes, soft roasted apple wedges and onion, a modest pool of smooth pale brown cream gravy. Not a whole chicken. |
| kycklingspett-paprika-yoghurtsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two oven-roasted chicken breast skewers alternating golden chicken pieces and roasted red bell pepper, beside white rice and a spoonful of pale garlic yoghurt sauce. Simple Swedish home meal. |
| kycklingschnitzel-potatis-artor | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken schnitzel: one large thin chicken breast cutlet coated in golden crisp breadcrumbs, beside peeled boiled potatoes and bright green peas. No sauce or extra garnish. |
| lax-dilltacke-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: A baked salmon fillet with pale creamy dill and mustard topping, small pink salmon edges showing underneath, beside peeled whole boiled potatoes. Sauce flecked with finely chopped dill, no lemon slices or vegetables. |
| sej-senapsgraddsas-ris | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish saithe fish chunks gently poached in pale creamy mustard and soft onion sauce, large white fish flakes visible, beside fluffy white basmati rice. No other vegetables. |
| torsk-tomat-ostgratang | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cod gratin: one thick white cod portion layered with red tomato slices and creamy bechamel, topped with lightly golden melted grated cheese and oregano, beside peeled boiled potatoes. Show a cut edge revealing white fish flakes. |
| kalvsylta-senap-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish homemade kalvsylta: two thick cold slices of pale veal brawn, finely chopped cooked veal set in clear pale savory jelly, beside peeled boiled potatoes, pickled beetroot slices and a small dollop of Swedish mustard. Not pate or sausage. |
| kolja-persiljesas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish poached haddock fillet in creamy white parsley sauce, large white fish flakes and chopped parsley visible, beside peeled boiled potatoes. |
| rodspatta-citron-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two thin lightly browned unbreaded plaice fillets in a little melted lemon butter, beside boiled peeled potatoes and green peas, no lemon slices or garnish. |
| sill-graddfil-knackebrod | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish herring lunch: bite-size pieces of pickled herring, peeled boiled potatoes, a dollop of sour cream topped with chopped chives and thin red onion, two rectangular pieces of dark rye crispbread. All on one plate. |
| rakor-agg-potatissallad | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish shrimp, egg and potato meal salad: pink peeled cooked shrimp, hard-boiled egg quarters, chunks of boiled potato, cucumber and iceberg lettuce, light creamy dill dressing. No avocado or other ingredients. |
| fiskgratang-rakor-dill | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish fish gratin in a small dark charcoal oval ceramic baking dish: cod and pink peeled shrimp in creamy dill sauce, bordered by golden piped mashed potato. White fish flakes visible in center. |
| laxburgare-dillsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One Swedish salmon burger in a golden bun, thick pan-fried coarsely minced pink salmon patty, lettuce, cucumber slices and creamy white dill sauce. No fries or garnish. |
| kycklinglarfile-svamp-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish boneless chicken thigh chunks and sliced browned button mushrooms in a pale creamy sauce over tagliatelle pasta. Simple home-style dish, no herb garnish. |
| kycklingfile-bacon-purjo | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish diced chicken breast in creamy sauce with small browned bacon strips and softened pale green leek slices, beside white rice. No other vegetables. |
| falukorv-ugn-senap-ost | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish oven-baked falukorv: a thick curved quarter of large pale pink sausage with deep crosswise cuts filled with melted golden cheese, mustard, tomato slices and soft onion, beside creamy mashed potatoes. |
| korvsoppa-rotfrukter | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: A deep matte dark charcoal ceramic bowl of Swedish clear sausage soup, thin hot dog rounds, cubes of potato and parsnip, carrot rounds and leek in golden clear broth. Entire bowl visible from directly above. |
| kassler-pasta-purjo | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pasta with thin pink smoked kassler pork strips and pale green leeks in light creamy white sauce, no other ingredients, no garnish. |
| kottfarspaj-tomat | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous quarter wedge of Swedish minced beef pie, golden shortcrust, visible browned finely crumbled beef under set egg custard, topped with tomato slices and golden melted cheese. |
| pasta-skinka-artor | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish quick pasta with pink smoked ham strips, bright green peas and pale creamy cheese sauce, short pasta, no garnish. |
| pasta-ostsas-broccoli | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Short pasta and green broccoli florets coated in smooth pale yellow cheese sauce. No meat, no other vegetables, no garnish. |
| kyckling-majssoppa | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Deep matte dark charcoal ceramic bowl of creamy Swedish chicken and sweetcorn soup, small chicken breast cubes, yellow corn, diced potatoes in pale lightly orange paprika broth, no garnish. |
| tomatsoppa-makaroner | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish thick red tomato soup with small elbow macaroni in a matte dark charcoal ceramic bowl, and a slice of dark wholegrain rye bread topped with yellow cheese on the same dark plate under the bowl. No herbs or other ingredients. |
| varma-mackor-svamp | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two rectangular open-faced hot toast sandwiches topped with thick creamy sliced button mushroom sauce and golden blistered melted cheese. Whole sandwiches on dark plate, no garnish. |
| bakpotatis-skinkrora | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One large baked skin-on potato cut with a cross and opened to show fluffy white interior, generously filled with cold creamy ham salad containing pink ham strips, yellow corn, tiny red onion pieces and pale yoghurt mayonnaise dressing. |
| omelett-skinka-ost | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One half of a folded golden omelet filled with smoked ham and melted yellow cheese, small side of sliced tomatoes and two slices of dark wholegrain rye bread, all on the plate. |
| scones-naturella | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two warm plain Swedish scone quarters with golden tops and softly crumbly pale interior, one broken to show crumb. No butter, jam, toppings or props. |
| blabarsmuffins-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One homemade blueberry muffin in a plain unprinted brown paper muffin liner, golden domed top with visible deep blue baked blueberries and a gently cracked surface. No scattered berries or garnish. |
| kladdkaka-kaffe | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One modest triangular wedge of Swedish coffee cocoa kladdkaka, dark brown thin cake with crackled top and dense fudgy interior, no frosting, cream or decoration. |
| pannacotta-vanilj-hallon | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One clear unlabelled low dessert glass of smooth ivory vanilla pannacotta topped with bright red raspberries, centered on matte dark charcoal ceramic plate. No herbs, utensils or props. |
| chokladmousse-gradde | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One clear unlabelled small dessert glass filled with dark chocolate mousse with gently swirled top and delicate airy texture, centered on matte dark charcoal ceramic plate. No cream garnish, berries, chocolate shavings or props. |
| flaskfile-senap-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pork tenderloin medallions in creamy mustard sauce over tagliatelle pasta, visible soft onion, no vegetables or garnish. |
| flaskfile-tomat-mozzarella | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish oven-baked pork tenderloin medallions in red tomato sauce with soft onion, topped with pools of melted white mozzarella, beside boiled peeled potatoes. |
| kotlett-purjograddsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Pan-fried boneless pork chop in creamy pale leek sauce, softened green leek rings visible, beside boiled peeled potatoes. |
| kassler-ostsas-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Thick pink Swedish smoked kassler slices with smooth pale yellow cheese sauce and boiled peeled potatoes. |
| hamburgare-bacon-dressing | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish bacon cheeseburger in golden bun, brown beef patty, melting yellow cheese, crisp browned bacon strips, lettuce, tomato, pale dressing. No fries. |
| hamburgare-svampstuvning | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish beef burger in a golden bun, thick browned beef patty topped with creamy sliced button mushroom stuvning, lettuce visible. No cheese, bacon or fries. |
| lovbiff-senapsfyllning | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two small rolled Swedish minute steaks filled with mustard, browned exteriors in pale cream gravy, beside peeled boiled potatoes. Clearly beef roulades, no toothpicks visible. |
| lovbiffsgryta-paprika | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish minute steak strips with red bell pepper and onion in creamy paprika sauce, beside fluffy white rice. |
| ryggbiff-pepparsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Pan-fried striploin steak partly covered with creamy tan cracked black pepper sauce and soft finely chopped onion, beside peeled boiled potatoes. |
| rostbiff-varm-smorgas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two open-faced dark rye bread sandwiches topped with thin roast beef slices, golden fried onion and melted golden cheese, fresh tomato wedges on same plate. |
| hogrevsgryta-morot-graddfil | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish slow-cooked chunky beef stew with substantial tender beef cubes and carrot rounds in a reddish-brown paprika tomato sauce enriched with sour cream, beside peeled boiled potatoes. |
| kottfars-potatispanna | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish one-pan dinner of browned minced beef, small cubes of potato, red bell pepper and onion in a thick red tomato sauce. No rice, pasta or garnish. |
| kottbullar-tomatsas-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Six small browned Swedish beef meatballs in thick red tomato sauce over spaghetti pasta. No cheese or garnish. |
| farsbiffar-senapsgraddsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two Swedish browned oval beef mince patties with pale creamy mustard gravy, beside peeled boiled potatoes. |
| farslada-pasta-ost | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous rectangular portion of baked short pasta and finely crumbled beef in tomato sauce, set egg custard holding together, golden melted cheese top. No garnish. |
| kycklingfile-dragon | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken breast chunks in pale creamy tarragon mustard sauce with fine green herb flecks and soft onion, beside peeled boiled potatoes. |
| kycklingfile-citronpasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish diced chicken breast in smooth pale creamy lemon and cheese sauce with onion, served with tagliatelle pasta. No lemon slices or garnish. |
| kyckling-graddsas-artor | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken breast chunks and bright green peas in pale creamy onion gravy, beside white rice. |
| kycklinglarfile-honung-senap | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish boneless chicken thigh chunks in pale golden honey mustard creme fraiche sauce with soft onions, beside white rice. |
| kycklinglarfile-tomatgryta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish boneless chicken thigh chunks in thick red tomato, garlic and onion stew with tiny oregano flecks, beside peeled boiled potatoes. |
| lax-purjograddsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One thick salmon fillet gently poached in pale creamy leek sauce, visible pale green leek rings, beside peeled boiled potatoes. |
| lax-senap-honung | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One baked salmon fillet with shiny golden mustard and honey glaze, beside white basmati rice and a small dollop of plain yoghurt. No lemon slices or vegetables. |
| laxgratang-broccoli | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One serving of salmon, potato and broccoli gratin, pink salmon chunks, green broccoli and sliced potato in pale cheese sauce with golden melted cheese top. |
| torsk-kaviargraddsas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish poached cod fillet with large white flakes in pale creamy pinkish smoked roe spread sauce, fine chopped dill on top, beside peeled boiled potatoes. No visible salmon roe pearls. |
| torsk-bacon-artor | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One thick baked white cod fillet topped with crisp browned bacon strips, beside peeled boiled potatoes and bright green peas, a little melted butter. |
| kycklingrisgratang-broccoli | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken and rice gratin, creamy baked white rice mixed with chicken breast chunks and green broccoli, lightly golden melted cheese top. One generous served portion. |
| kycklingpastagratang | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish chicken and pasta gratin, short pasta and chicken chunks in red tomato and onion sauce with golden melted cheese top. One portion. |
| kyckling-vitlok-tunnbrod | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One soft Swedish tunnbröd wrap cut diagonally in half, filled with browned chicken breast strips, iceberg lettuce, cucumber and creamy garlic yoghurt sauce. Filling clearly visible. |
| hel-kyckling-paprika-vitlok | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One serving of carved whole roast chicken with golden paprika skin, a leg and breast slices, beside roasted potato wedges, soft roasted red bell pepper and a small dollop of PURE WHITE garlic yoghurt sauce. The cold sauce is plain white yoghurt with garlic and lemon, contains no paprika and is not mixed with pan juices. No orange sauce. |
| kycklingklubbor-barbecuesas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two small roasted chicken drumsticks with glossy dark reddish homemade barbecue glaze, beside golden roasted potato wedges and a little slaw made ONLY from finely shredded pale green WHITE CABBAGE with plain white yoghurt dressing. Absolutely no purple cabbage, red cabbage, carrots or other vegetables in the slaw. |
| torsk-curry-apple | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cod fish pieces and apple wedges in a creamy golden yellow curry sauce with softened onion, beside white rice. |
| sej-tomat-purjogryta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish fish stew of large white saithe chunks, softened leek rings and crushed tomatoes in red sauce, beside peeled boiled potatoes. |
| sej-osttacke | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish baked saithe fillet with lightly golden cheese topping in pale creamy sauce, beside peeled boiled potatoes, no other vegetables. |
| kolja-citron-ugn | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One baked white haddock fillet with melted lemon and parsley butter, beside peeled boiled potatoes. No lemon slices. |
| rodspatta-rakfyllning | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two small rolled white plaice fillets stuffed with chopped pink shrimp and dill, creamy pale sauce around the rolls, beside fluffy white rice. No toothpicks visible. |
| sill-loksas-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two thin pan-fried fresh herring fillets with silver skin and brown edges, beside peeled boiled potatoes and creamy white onion sauce with visible softened onion strands. |
| rakpaj-dill | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous quarter wedge of Swedish shrimp and leek pie, golden shortcrust, set pale egg custard containing pink peeled shrimp, green leek and dill, lightly golden melted cheese top. |
| fiskfarsbiffar-potatismos | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two homemade white fish mince patties with golden browned crust, beside creamy mashed potatoes. No bun, sauce or vegetables. |
| fiskgratang-curry | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One oven-baked cod portion in golden yellow creamy curry and onion sauce, beside white rice. No broccoli or other vegetables. |
| korvgratinerad-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One serving of Swedish baked short pasta and diced falukorv casserole, pale set egg custard with a golden melted cheese top. |
| frukostkorv-pepparrot | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two small plump pale Swedish frukostkorv sausages, smooth unbrowned casings, beside boiled peeled potatoes and creamy white horseradish sauce. |
| korv-potatismos-boston | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Three gently poached smooth pink hot dog sausages beside creamy mashed potatoes and a spoonful of creamy chopped pickle, red onion and mustard relish. No bun or ketchup. |
| prinskorvspytt | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish skillet hash of golden potato cubes, browned small prinskorv sausage pieces and onion, topped with one sunny-side-up fried egg. |
| skink-broccolipaj | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous quarter wedge of Swedish ham and broccoli pie, golden shortcrust, pink ham cubes and green broccoli in pale set egg custard, golden cheese top. |
| kycklingpaj-purjo | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous quarter wedge of Swedish chicken and leek pie, golden shortcrust, white chicken chunks and pale green leek in set egg custard, golden cheese top. |
| laxpaj-spenat | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous quarter wedge of Swedish salmon and spinach pie, golden shortcrust, pink salmon chunks and dark green spinach in pale set egg custard, lightly golden melted cheese top. |
| potatispurjogratang-skinka | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One serving of creamy Swedish sliced potato gratin with pink smoked ham strips and pale green leek rings, golden melted cheese top. |
| pastagratang-skinka-tomat | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of Swedish short pasta and pink smoked ham gratin in red tomato sauce and set pale egg custard, golden melted cheese top. |
| pasta-bacon-champinjon | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Tagliatelle pasta coated in pale cream sauce with browned bacon strips, sliced brown button mushrooms and softened finely chopped onion. No garnish. |
| pasta-skinka-senap | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Penne pasta with pink smoked ham strips and finely softened onions in pale creamy mustard sauce. No other vegetables or garnish. |
| chokladmuffins-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One homemade chocolate muffin in a plain unprinted brown paper liner, dark cocoa domed cracked top and soft brown crumb, no frosting, chocolate chunks or garnish. |
| appelmuffins-kanel | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One homemade apple cinnamon muffin in a plain unprinted brown paper liner, golden domed top with small baked apple cubes and fine cinnamon flecks, no frosting. |
| bananmuffins-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One homemade banana muffin in a plain unprinted brown paper liner, warm golden-brown domed cracked top, soft banana crumb visible in a small broken edge. No nuts or frosting. |
| hallonmuffins-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One homemade raspberry muffin in a plain unprinted brown paper liner, golden domed top with visible red baked raspberries. No frosting or garnish. |
| kokostoppar-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two small homemade Swedish coconut macaroons shaped as rustic pyramids with crisp golden tips, ivory shredded coconut texture, no chocolate dip or garnish. |
| havrekakor-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Three round homemade Swedish oat cookies, thin golden brown, visible rolled oat flakes and slightly craggy edges, no raisins or chocolate. |
| syltkakor-hallon | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Three small Swedish thumbprint cookies, pale golden shortbread circles with a neat red raspberry jam center. No powdered sugar or garnish. |
| citron-sockerkaka | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One modest RECTANGULAR slice cut from a Swedish homemade lemon LOAF cake baked in a long rectangular bread tin, a flat horizontal base, rounded golden-brown top crust and pale yellow tender crumb. This is a slice of a long loaf, NOT a triangular wedge from a round cake. No icing, decoration or props. |
| kanelrutor-apple | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One square piece of Swedish apple tray cake, tender pale sponge with thin baked apple wedges pressed into top, visible fine cinnamon, no icing or garnish. |
| filmjolkslimpa-havre | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two slices of homemade Swedish filmjölkslimpa, dense medium brown wholegrain loaf with visible rolled oats and deep brown crust. No seeds, nuts, butter or toppings. |
| havrescones-russin | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two rustic triangular Swedish oat scone quarters, golden rough tops, visible oat flakes and dark raisins in the pale crumb. No toppings or props. |
| ostfrallor-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One round homemade Swedish cheese bread roll with a golden melted grated cheese top, one small broken edge showing fluffy white bread crumb. No filling or other toppings. |
| kladdkaka-vit-choklad | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One modest triangular wedge of Swedish white chocolate kladdkaka, pale ivory dense fudgy interior, thin lightly golden top and edges. No frosting, powdered sugar or garnish. |
| pannacotta-choklad | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One clear unlabelled low dessert glass filled with smooth milk-brown chocolate pannacotta, perfectly smooth flat top, centered on matte dark charcoal ceramic plate. No garnish or cream. |
| chokladpudding-hemgjord | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One small matte dark charcoal ceramic dessert bowl filled with glossy dark brown homemade chocolate pudding, smooth softly swirled surface. No cream or garnish. |
| ugnsapple-havre | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of oven-baked apple wedges with skins still on, covered in golden crisp oat crumble with visible rolled oats and cinnamon. No vanilla sauce or ice cream. |
| paron-smultacke | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of oven-baked pear wedges with green skins still on, covered in golden crisp oat crumble with visible rolled oats. No vanilla sauce or ice cream. |
| barpaj-havre | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of Swedish raspberry and blueberry crumble, deep purple red juicy berry filling under golden oat crumble topping with visible rolled oats. No vanilla sauce, ice cream or garnish. |
| mannagrynspudding-bar | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One generous scoop of Swedish baked semolina pudding, firm pale creamy set interior with golden brown top, beside a spoonful of raspberries. No sauce or cream. |
| risgrynsmellanmal-hallon | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of creamy cold rice and yoghurt pudding, visible small rounded white rice grains, topped with bright red raspberries. No garnish or props. |
| banangrot-kanel | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of creamy banana oat porridge, topped only with banana slices and a light dusting of cinnamon. No nuts, seeds or other fruit. |
| hallonsmoothie-banan | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One clear unlabelled drinking glass of thick raspberry banana yoghurt smoothie, natural deep pink color with tiny raspberry seeds, centered on matte dark charcoal ceramic plate. No straw or garnish. |
| aggsmorgas-kaviar | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two open-faced dark rye bread sandwiches topped with cucumber rounds, sliced hard-boiled eggs with firm yellow yolks, and modest small ribbons of Swedish pink smoked roe spread from a tube. No actual tube, no other ingredients. |
| skinktoast-senap | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One toasted ham and cheese sandwich made from golden white sliced bread, cut diagonally into two triangles showing pink smoked ham and melted yellow cheese, small side of red tomato wedges. |
| keso-frukt-havre | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of white cottage cheese topped with small red-skinned apple and green-skinned pear cubes, rolled oat flakes and chopped walnuts. No berries or honey. |
| pasta-tonfisk-majs | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish penne pasta with flaked canned tuna, yellow sweetcorn and soft onion in red crushed tomato sauce. No cheese or garnish. |
| pasta-rakor-citron-dill | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish tagliatelle pasta with peeled pink shrimp in pale creamy lemon and dill sauce. No other vegetables or lemon slices. |
| pasta-tomat-gradde | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish pasta in smooth creamy orange-red tomato and onion sauce, fine oregano flecks, no meat, cheese or garnish. |
| pasta-kottfars-creme-fraiche | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish penne pasta with finely crumbled beef and soft onion in thick creamy orange-red tomato creme fraiche sauce. No other vegetables or cheese. |
| aggsallad-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish meal salad of boiled potato chunks, hard-boiled egg quarters, crisp cucumber, iceberg lettuce and a modest creamy mustard dressing. No other ingredients. |
| skinksallad-pasta | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cold pasta salad of short pasta, pink smoked ham strips, yellow sweetcorn, cucumber and tomato chunks, lightly coated in yoghurt dressing. |
| kasslersallad-apple | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish smoked kassler pork salad with pink pork strips, crisp red-skinned apple cubes, boiled potato chunks and iceberg lettuce, creamy mustard dressing. |
| rakpasta-sallad-dill | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cold pasta salad of short pasta, peeled pink shrimp, cucumber, green peas and finely chopped dill, pale creamy lemon yoghurt dressing. |
| kycklingsallad-currydressing | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish cold chicken salad with chicken breast chunks, short pasta, red-skinned apple cubes, iceberg lettuce, yellow corn and creamy pale yellow curry dressing. |
| bakpotatis-tonfiskrora | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One large baked skin-on potato cut with a cross and opened to show fluffy white interior, generously filled with a creamy flaked tuna salad containing yellow corn and tiny red onion pieces. |
| broccolisoppa-ostsmorgas | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of smooth green broccoli and potato soup, beside one slice of dark wholegrain rye bread topped with yellow cheese, all on the same dark plate. No cream swirl or garnish. |
| kyckling-nudelsoppa-vardag | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of Swedish clear chicken noodle soup, white chicken chunks, short egg noodles, thin carrot rounds and leek rings in golden clear broth. No other vegetables. |
| potatis-ostsoppa | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of smooth pale yellow potato and cheese soup, thick creamy texture with tiny flecks of black pepper. No garnish or bread. |
| blomkalsgratang-skinka | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of Swedish cauliflower, sliced potato and smoked ham gratin, pale cauliflower florets and pink ham strips in creamy white sauce with golden melted cheese top. |
| rislada-skinka-artor | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One portion of Swedish baked rice casserole with pink smoked ham strips, green peas, set pale egg custard and golden melted cheese top. |
| fiskrisgryta-majs | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish one-pot fish and rice stew, large white cod chunks, fluffy rice grains, yellow sweetcorn and soft onion in thick red tomato sauce. No other vegetables. |
| rakwrap-curry | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One soft Swedish tunnbröd wrap cut diagonally in half, filled with peeled pink shrimp in pale yellow curry yoghurt mayonnaise dressing, shredded iceberg lettuce and cucumber sticks. No other fillings. |
| aggrora-skinkmacka | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two open-faced dark rye bread sandwiches topped with pink smoked ham and soft pale yellow scrambled eggs, with red tomato slices alongside. No herbs or other ingredients. |
| tonfiskmacka-rora | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two open-faced dark rye bread sandwiches topped with cucumber rounds and a thick creamy flaked tuna and finely chopped red onion spread. No other toppings. |
| potatisomelett-ost | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One large quarter wedge of Swedish thick potato and cheese omelet, golden exterior and pale set egg interior with visible thin potato and soft onion layers, beside red tomato slices. |
| makrillmacka-agg | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Two open-faced dark rye bread sandwiches topped with cucumber slices, canned mackerel flakes in red tomato sauce, hard-boiled egg quarters and finely chopped red onion. |
| kottbullar-stuvade-makaroner | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Six small browned Swedish beef meatballs beside creamy white stuvade makaroner, elbow macaroni in smooth thick white milk sauce. No gravy, ketchup, vegetables or garnish. |
| kycklingpasta-majs | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: Swedish penne pasta with chicken breast chunks, yellow sweetcorn and soft onion in pale creamy lightly orange paprika sauce. No other vegetables. |
| kottfarssoppa-potatis | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One matte dark charcoal ceramic bowl of Swedish minced beef soup, finely crumbled beef, small potato cubes, carrot pieces and onion in red tomato broth. No other vegetables. |
| hel-kyckling-citron-oregano | Godkänd | Use case: photorealistic-natural. Square 1024x1024 photorealistic editorial food photograph. A normal single serving. Camera straight overhead, matte dark charcoal ceramic plate on a pale natural oak table, soft natural daylight and gentle shadows, true-to-life colors and textures, whole plate framed with a narrow margin. No text, logos, hands, people, utensils or props. Subject: One serving of carved whole roast chicken with golden oregano-flecked skin, one leg and slices of breast, beside roasted potato and carrot chunks and a small dollop of PURE WHITE garlic lemon yoghurt. No lemon slices or other vegetables. |

## Slutkontroll efter fortsättningsgranskning, 2026-12-19

Arbetskopian innehöll redan målets 150 grundrecept och 21 lättare varianter när denna fortsättning började. Inga ytterligare rätter har lagts till. Samtliga 150 grundrecept och tillhörande varianter har kontrollerats på nytt och stegen lästs igenom.

### Rättningar i denna fortsättning

- Äppel- och chokladmuffins: tydligare uppräkning av de torra ingredienserna. Felaktig hänvisning till nästa steg i chokladmuffinsen borttagen.
- Kycklingsallad med currydressing: anger att de återstående 2 g salt används i dressingen efter att 3 g använts i pastavattnet.
- Laxpaj med spenat: fyllningen läggs i pajskalet en gång; den upprepade instruktionen är borttagen.
- Hel kyckling med äpple och gräddsås samt rostbiff med potatissallad: förklarar när potatisen ska kokas medan köttet är i ugnen.
- Pasta med bacon och champinjoner, krämig färspasta och pasta med krämig tomatsås: såsen förbereds före pastakokningen och hålls varm så att färdig pasta kan blandas direkt vid servering. Saltmängderna för sås och kokvatten anges separat. Ändringarna gäller även respektive lättare variant där sådan finns.

Endast tillagningssteg har ändrats i receptfilerna. Ingredienser, mängder, portioner och övriga metadata är oförändrade jämfört med git HEAD vid denna körning. Inga nya bilder behövdes.

### Verifierat i denna körning

- `node scripts/recipes/v8-a-check.mjs --live`: godkänd. Katalog hämtad 2026-12-19T10:12:52.653Z, matchning påbörjad 2026-12-19T10:12:52.653Z. 150/150 rätter har 0 omatchade ingredienser i samtliga varianter, inga oväntade valda livsmedelsnamn och inga saknade bilder. Alla varianter har beräknade poäng. 377 unika ingrediensrader har kontrollerats med oförändrad produktionsmatchning. Endast publika läsningar har gjorts; matchningsskrivningen fångas lokalt.
- Schema och dubblettkontroll mot lokala befintliga recept, andra v8-filer i denna checkout och 393 publika recept: godkänd. Det andra kontots ännu ej integrerade worktree ingår inte i denna kontroll.
- Alla 150 WebP-filer har avkodats med Pillow, kontrollerats som 1024 × 1024 och under 200 000 byte samt granskats visuellt igen på sex kontaktblad. Storlekar: 89,776–199,692 byte, totalt 24,781,924 byte. Bilderna föreställer rätt maträtt; ingen text, logga eller hand upptäcktes. Små dekorativa örter förekommer på vissa bilder. Befintliga bilder och prompter har behållits.
- `npm run typecheck`: godkänd efter rättningarna.
- `npm test` via `node scripts/verify-data.mjs test`: 1 393 godkända, 47 överhoppade, inga underkända. Alla tester kördes utan filtrering; de befintliga v8-a-testerna ingår. Ingen programlogik ändrades, så inga nya tester lades till för dessa textändringar. Databastesterna som hoppas över utan PGlite är inte verifierade här.
- Vite-bygge via `node scripts/verify-data.mjs build` (kör `npm exec -- vite build`): godkänt efter rättningarna. Projektets befintliga kontrollskript speglar React-plugin och @-alias och lägger konfiguration/cache i tempkatalog för att inte skriva genom node_modules-symlänken. Vite varnar fortsatt för paket över 500 kB.
- Ingen databas eller server har skrivits till. Inga paket har installerats, ingen migration har skapats och inget har committats eller pushats.

### Ändrade filer i denna fortsättning

- `data/recipes/v8/appelmuffins-kanel.json`
- `data/recipes/v8/chokladmuffins-vardag.json`
- `data/recipes/v8/hel-kyckling-apple-graddsas.json`
- `data/recipes/v8/kycklingsallad-currydressing.json`
- `data/recipes/v8/laxpaj-spenat.json`
- `data/recipes/v8/pasta-bacon-champinjon.json`
- `data/recipes/v8/pasta-kottfars-creme-fraiche.json`
- `data/recipes/v8/pasta-tomat-gradde.json`
- `data/recipes/v8/rostbiff-kramig-potatissallad.json`
- `docs/recept/v8-a-lista.md`: uppdaterad katalogkontroll, beräkning och denna överlämning.

### Claude/v8-c vid driftsättning och kvarvarande verifiering

Ingen ny migration ingår i v8-a. Importera de 150 grundrecepten och 21 lättare varianterna via v8-c:s granskade flöde, som behöver hantera underkatalogen och avsaknaden av nr. Använd de rättade receptfilerna och bevara servings, yield_unit och serving_role så att värden för en kakbit eller brödskiva inte tolkas som en hel måltid. Granska och validera eventuell importmigration separat med PGlite, ladda upp de 150 bilderna och verifiera produktionsmatchning, poäng och receptvisning före publicering. Inga nya kategorier behövs.

Provlagning, verkligt svinn, smak och exakta tillagningstider har inte verifierats. Appimport, mobilvisning, serveruppladdning, produktionsmatchning efter import och publicering är inte genomförda. Näringsvärden och poäng är uppskattningar från angivna mängder och valda katalogvaror.

Öppna frågor: inga nya produkt- eller kategorifrågor. Samordnad dubblettkontroll mot v8-b:s slutleverans samt import och publicering återstår hos v8-c/Claude.
