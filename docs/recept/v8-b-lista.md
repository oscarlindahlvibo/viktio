# V8-b · Helgmat, världens kök och nya råvaror

150 rätter för fyra personer, varav 30 har en lättare variant. Varje rad motsvarar en fil i `data/recipes/v8/` och en bild i `media/recipes/`. Filnamnen är rättens slug med ändelsen `.json` respektive `.webp`. Den lättare varianten delar bilden med den klassiska.

## Kontroller den 19 december 2026

Vid uppföljningen fanns redan 150 rätter. I ägg Benedict och ägg Florentine förtydligades pocheringen. Hummerlinguine och puttanesca fick tydligare instruktioner för att laga pasta och sås samtidigt. I de lättare varianterna av hummerlinguine, bönstroganoff och oxfilé med gorgonzola respektive pepparsås står det nu hur man vispar ihop redningen och när den ska tillsättas.

Efter ändringarna kontrollerades alla 180 varianter på nytt mot schemat och den aktuella livsmedelskatalogen. Samtliga poäng i tabellerna var oförändrade. Alla 150 bilder avkodades igen och jämfördes med respektive slug i en miniatyröversikt.

- De sex omgångarna innehåller 25 rätter var. Samtliga dokument är i format 1 utan `nr`. Vid Zod-kontrollen fick varje dokument ett tillfälligt giltigt nummer i minnet. Alla varianter har 4–8 steg.
- Ingen slugkrock med de 218 befintliga rätterna eller de 150 filerna i v8-a vid kontrollen. Kategorier och måltider följer appens befintliga värden. Även festkött ligger under `vardag` eftersom det saknas en särskild festkategori.
- Poängen per portion beräknades med produktionskodens `matchIngredient`, skrivskyddad `match_food`, katalogens näringsrader och `aggregate` med V2. Matchningsresultat fångades lokalt. Av 1 711 ingrediensrader i 180 varianter matchades 1 515. Parsern ignorerade avsiktligt 196 rader med vatten, kryddor, örter eller bakpulver. **0 omatchade**. Alla 30 lättare varianter gav minst 20 % lägre poäng med denna katalog.
- Alla 150 bilder har granskats visuellt och avkodats som WebP i 1 024 × 1 024 pixlar. Filstorlekarna är 144 160–183 074 byte. Bilderna är illustrationer av serveringen. Följ mängderna i receptet.
- Ingrediensvikter gäller ätlig del. I recepten används bland annat salladsost för fetaost, blåmögelost för gorgonzola, lammkotlett för den ätliga delen av racks och gult majsmjöl som näringsmässig approximation för förkokt vitt arepamjöl. Använd förkokt mjöl till arepas. Grillfett, koklag och marinad kan delvis bli kvar efter tillagningen. Se även [receptformat och katalogkällor](schema.md).
- Ingen provlagning, import, uppladdning eller kontroll i den driftsatta appen har gjorts. Poäng kan ändras om katalogen eller matchningsreglerna ändras.

## 1. Festmat, internationella rätter och gröna alternativ

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| hummerlinguine | Hummerlinguine med vitt vin och tomat | fisk | dinner | 15 | 11,2 | Granskad |
| oxfile-parmesan | Oxfilé med parmesan, rucola och klyftpotatis | vardag | dinner | 15,4 | — | Granskad |
| oxfile-peppar | Pepparstek på oxfilé med rotselleripuré | vardag | dinner | 18,5 | 13,8 | Granskad |
| anka-apelsin | Ankbröst med apelsinglaze och rödkål | vardag | dinner | 10,1 | — | Granskad |
| hjort-rodvin | Hjortgryta med rödvin och potatismos | vardag | dinner | 17,4 | — | Granskad |
| krafttoast | Kräfttoast med dill och stenbitsrom | buffe | any | 8,6 | 6,2 | Granskad |
| hummersallad | Hummersallad med mango, gurka och lime | sallad | lunch | 8 | — | Granskad |
| boeuf-bourguignon | Boeuf bourguignon med smålök och potatis | vardag | dinner | 16,7 | — | Granskad |
| coq-au-vin | Coq au vin med champinjoner och mos | vardag | dinner | 21,2 | 16,8 | Granskad |
| ratatouille-bonor | Ratatouille med vita bönor och basilika | vegetariskt | dinner | 5,5 | — | Granskad |
| mujaddara | Mujaddara med mörkstekt lök och yoghurt | vegetariskt | dinner | 16,4 | — | Granskad |
| fattoush | Fattoush med rädisor och rostat tunnbröd | sallad | lunch | 7,7 | — | Granskad |
| bulgogi-paron | Bulgogi med päron och sesamgurka | vardag | dinner | 16,8 | — | Granskad |
| tofu-donburi | Donburi med glaserad tofu och broccoli | vegetariskt | dinner | 15,2 | — | Granskad |
| gron-shakshuka | Grön shakshuka med purjolök och fetaost | vegetariskt | breakfast | 7,9 | — | Granskad |
| patatas-bravas | Patatas bravas med chili och vitlöksmajonnäs | buffe | any | 11 | 8 | Granskad |
| gambas-mango | Räktacos med mango och limekål | fisk | dinner | 14,5 | — | Granskad |
| rodbetscarpaccio | Rödbetscarpaccio med fetaost och valnötter | buffe | any | 7,7 | — | Granskad |
| bovete-apple | Bovetegröt med kaneläpple och mandel | frukost | breakfast | 12,1 | 9,4 | Granskad |
| kvarg-kakao | Chokladkvarg med banan, hallon och jordnötter | frukost | breakfast | 8,3 | — | Granskad |
| blomkalsris-sesam | Sesamstekt blomkålsris med ägg och ärtor | vegetariskt | lunch | 6,7 | — | Granskad |
| zucchini-pesto | Zucchinispaghetti med pesto och mozzarella | vegetariskt | lunch | 13,1 | — | Granskad |
| kikartsplattar | Kikärtsplättar med gurkyoghurt | vegetariskt | lunch | 13,5 | — | Granskad |
| morotslax | Morotslax på rågbröd med dill och färskost | frukost | breakfast | 8,5 | 5,5 | Granskad |
| svartbonmousse | Chokladmousse på svarta bönor med hallon | mellanmal | snack | 5,5 | — | Granskad |

## 2. Italien, Grekland och Spanien

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| vitello-tonnato | Vitello tonnato med gröna oliver | buffe | any | 13,7 | 10,7 | Granskad |
| saltimbocca-kalv | Saltimbocca på kalv med gröna bönor | vardag | dinner | 10,7 | — | Granskad |
| osso-buco | Osso buco med krämig polenta | vardag | dinner | 18,6 | — | Granskad |
| arancini-mozzarella | Arancini med mozzarella och tomatsås | buffe | any | 20 | — | Granskad |
| panzanella | Panzanella med tomat och basilika | sallad | lunch | 9 | — | Granskad |
| caponata | Caponata på rostat bröd | buffe | any | 9,3 | — | Granskad |
| pasta-norma | Pasta alla Norma med aubergine | vegetariskt | dinner | 13,2 | — | Granskad |
| puttanesca | Spaghetti alla puttanesca med gröna oliver | fisk | dinner | 12,1 | — | Granskad |
| citronrisotto | Citronrisotto med grön sparris | vegetariskt | dinner | 15 | — | Granskad |
| frittata-potatis | Potatisfrittata med spenat och parmesan | vegetariskt | breakfast | 9 | — | Granskad |
| souvlaki-lamm | Lammsouvlaki med tzatziki och tunnbröd | vardag | dinner | 19,5 | 13,7 | Granskad |
| spanakorizo | Spanakorizo med citron och fetaost | vegetariskt | lunch | 13,3 | — | Granskad |
| melitzanosalata | Melitzanosalata med rostat tunnbröd | buffe | any | 8 | — | Granskad |
| saganaki-feta | Panerad fetaost med honung och sesam | buffe | any | 15,7 | — | Granskad |
| avgolemono | Avgolemono med kyckling och ris | soppa | lunch | 6,5 | — | Granskad |
| gazpacho-mandel | Gazpacho med rostad mandel | soppa | lunch | 7,2 | — | Granskad |
| tortilla-espanola | Tortilla española med grönsallad | vegetariskt | lunch | 11,3 | — | Granskad |
| pan-con-tomate | Pan con tomate med vitlök | buffe | any | 7,9 | — | Granskad |
| dadlar-bacon | Baconlindade dadlar | buffe | any | 4,9 | — | Granskad |
| albondigas | Albóndigas i kryddig tomatsås | buffe | any | 8,8 | — | Granskad |
| pimientos-fyllda | Rostad paprika med tonfisk och vita bönor | fisk | lunch | 5,2 | — | Granskad |
| ensalada-naranja | Apelsinsallad med fänkål och gröna oliver | sallad | any | 5,6 | — | Granskad |
| chorizo-vin | Chorizo i rödvin med rostat bröd | buffe | any | 10,4 | — | Granskad |
| champinjoner-vitlok | Champinjoner i vitlökssmör med persilja | buffe | any | 7,4 | — | Granskad |
| ostbricka-paron | Ostbricka med päron, vindruvor och valnötter | buffe | dinner | 21,2 | — | Granskad |

## 3. Asien och Mellanöstern

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| dal-tadka | Dal tadka med chili och rostad spiskummin | vegetariskt | dinner | 13,1 | — | Granskad |
| palak-tofu | Palak med krispig tofu | vegetariskt | dinner | 15,3 | — | Granskad |
| biryani-kyckling | Kycklingbiryani med mandel och russin | vardag | dinner | 17,2 | — | Granskad |
| aloo-gobi | Aloo gobi med gröna ärtor | vegetariskt | lunch | 6,7 | — | Granskad |
| chana-chaat | Chana chaat med mynta och lime | sallad | lunch | 8,7 | — | Granskad |
| korma-mandel | Kycklingkorma med mandel och kardemumma | vardag | dinner | 19 | 12,9 | Granskad |
| shawarma-kyckling | Kycklingshawarma med vitlöksyoghurt | vardag | dinner | 14,5 | — | Granskad |
| kibbeh-plat | Kibbeh i ugn med gurkyoghurt | vardag | dinner | 19,7 | — | Granskad |
| tabbouleh | Tabbouleh med mynta och mycket persilja | sallad | lunch | 8,3 | — | Granskad |
| baba-bonor | Vit bönkräm med rostad paprika | vegetariskt | lunch | 11,2 | — | Granskad |
| kofta-lamm | Lammkofta med bulgur och tomatsallad | vardag | dinner | 17,2 | — | Granskad |
| bibimbap-tofu | Bibimbap med tofu och stekt ägg | vegetariskt | dinner | 13,9 | — | Granskad |
| katsu-kyckling | Kycklingkatsu med vitkål och ris | vardag | dinner | 17,6 | — | Granskad |
| oyakodon | Oyakodon med kyckling och ägg | vardag | dinner | 10,7 | — | Granskad |
| gyudon | Gyudon med ingefära och mjuk lök | vardag | dinner | 13,9 | — | Granskad |
| yakitori | Yakitori med purjolök och sojaglaze | vardag | dinner | 9,7 | — | Granskad |
| sesamnudlar | Kalla sesamnudlar med jordnötter och gurka | vegetariskt | lunch | 17,2 | — | Granskad |
| kung-pao | Kung pao-kyckling med jordnötter | vardag | dinner | 14,2 | — | Granskad |
| mapo-tofu | Mapo-inspirerad tofu med nötfärs och chili | vardag | dinner | 14,7 | — | Granskad |
| tom-kha | Tom kha-inspirerad kokossoppa med kyckling | soppa | dinner | 15,6 | 6,8 | Granskad |
| larb-kyckling | Larb med kyckling, mynta och lime | sallad | lunch | 4,4 | — | Granskad |
| som-tam-morot | Som tam på morot med jordnötter | sallad | lunch | 6 | — | Granskad |
| banh-mi-tofu | Bánh mì med tofu och snabbpicklad morot | vegetariskt | lunch | 16,3 | — | Granskad |
| bun-rakor | Vietnamesisk nudelsallad med räkor och mynta | sallad | lunch | 13,3 | — | Granskad |
| salladsbatar-rakor | Salladsbåtar med räkor och jordnötsdipp | fisk | lunch | 9,4 | — | Granskad |

## 4. Latinamerika, Karibien och Afrika

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| ceviche-rakor | Ceviche på kokta räkor med majs och avokado | fisk | lunch | 5 | — | Granskad |
| empanadas-not | Empanadas med nötfärs och oliver | vardag | dinner | 22,4 | — | Granskad |
| mole-kyckling | Kyckling i snabb mole med kakao och mandel | vardag | dinner | 12,8 | — | Granskad |
| enchiladas-bonor | Enchiladas med svarta bönor och majs | vegetariskt | dinner | 17,7 | 13,9 | Granskad |
| huevos-rancheros | Huevos rancheros med svarta bönor | frukost | breakfast | 13,5 | — | Granskad |
| quesadilla-spenat | Quesadillas med spenat, majs och ost | vegetariskt | lunch | 14,3 | 10,8 | Granskad |
| tostadas-tonfisk | Tostadas med tonfisk och avokado | fisk | lunch | 12,2 | — | Granskad |
| pozole-majs | Pozole-inspirerad fläsksoppa med majs | soppa | dinner | 7,4 | — | Granskad |
| elote-sallad | Elotesallad med rostad majs och lime | buffe | any | 7,3 | 4,7 | Granskad |
| arepas-ost | Arepas med ost och avokado | vegetariskt | lunch | 17,7 | — | Granskad |
| feijoada | Feijoada med fläsk, svarta bönor och apelsin | vardag | dinner | 17,3 | — | Granskad |
| moqueca | Moqueca med torsk, paprika och kokos | fisk | dinner | 17,2 | 10,8 | Granskad |
| lomo-saltado | Lomo saltado med tomat och ugnspommes | vardag | dinner | 15,5 | — | Granskad |
| chimichurri-biff | Ryggbiff med chimichurri och rostad paprika | vardag | dinner | 12,3 | — | Granskad |
| ropa-vieja | Ropa vieja med långkokt högrev | vardag | dinner | 14,8 | — | Granskad |
| moros-cristianos | Kubanskt ris med svarta bönor | vegetariskt | lunch | 11,6 | — | Granskad |
| jerk-kyckling | Jerk-inspirerad kyckling med ananassalsa | vardag | dinner | 11,9 | — | Granskad |
| karibisk-fisk | Karibisk torsk med syrliga paprikastrimlor | fisk | dinner | 4,8 | — | Granskad |
| jollof-ris | Jollofris med rostade kycklingben | vardag | dinner | 19,1 | — | Granskad |
| mafe-gronsaker | Grönsaksmafé med jordnötter och spenat | vegetariskt | dinner | 15,8 | — | Granskad |
| yassa-kyckling | Yassakyckling med citronlök och oliver | vardag | dinner | 19,8 | — | Granskad |
| tagine-lamm | Lammtagine med dadlar och mandel | vardag | dinner | 17,4 | — | Granskad |
| harira | Harira med linser, kikärter och tomat | soppa | dinner | 8,2 | — | Granskad |
| koshari | Koshari med tomatsås och brynt lök | vegetariskt | dinner | 14 | — | Granskad |
| misir-wot | Misir wot med tunnbröd och tomatsallad | vegetariskt | dinner | 12,5 | — | Granskad |

## 5. Växtbaserat, fullkorn och frukost

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| tempeh-jordnot | Tempeh med jordnötssås och quinoa | vegetariskt | dinner | 20,7 | — | Granskad |
| tempeh-tacos | Tempehtacos med majs och avokado | vegetariskt | dinner | 22,9 | — | Granskad |
| tempeh-broccoli | Sesamglaserad tempeh med broccoli | vegetariskt | dinner | 20,3 | — | Granskad |
| surkal-apple | Ljummen surkål med äpple och vita bönor | vegetariskt | lunch | 9,8 | — | Granskad |
| surkal-potatis | Potatisplättar med surkål och dill | vegetariskt | lunch | 14,1 | — | Granskad |
| sotpotatis-tahini | Bakad sötpotatis med kikärter och tahini | vegetariskt | dinner | 14,7 | — | Granskad |
| quinoa-mango | Quinoaskål med mango och edamame | sallad | lunch | 15,2 | — | Granskad |
| mathavre-betor | Mathavre med rödbetor och krispig grönkål | sallad | lunch | 16,6 | — | Granskad |
| matvete-paron | Matvetesallad med päron och blåmögelost | sallad | lunch | 18,7 | — | Granskad |
| gronkal-caesar | Grönkålscaesar med rostade kikärter | sallad | lunch | 15,6 | 10,4 | Granskad |
| broccoli-miso | Misorostad broccoli med tofu och ris | vegetariskt | dinner | 15,8 | — | Granskad |
| morotsnudlar | Morotsnudlar med edamame och jordnötssås | vegetariskt | lunch | 11,7 | — | Granskad |
| blomkalsbiff-tahini | Rostad blomkålsbiff på vit bönpuré | vegetariskt | dinner | 8,3 | — | Granskad |
| linsbolognese | Linsbolognese med fullkornsspaghetti | vegetariskt | dinner | 10,8 | — | Granskad |
| bonstroganoff | Stroganoff på vita bönor och champinjoner | vegetariskt | dinner | 16,6 | 11,8 | Granskad |
| tofurora | Tofuröra med spenat på rågtoast | frukost | breakfast | 8,6 | — | Granskad |
| bovetegalett | Bovetegalett med ägg, spenat och ost | frukost | breakfast | 11,6 | 8,7 | Granskad |
| kesoplattar-banan | Bananplättar med keso och blåbär | frukost | breakfast | 10,3 | — | Granskad |
| chiabowl-mango | Chiafrukost med mango, kvarg och kokos | frukost | breakfast | 11 | — | Granskad |
| havregryn-morot | Ugnsbakad morotsgröt med valnötter | frukost | breakfast | 18,7 | 12,1 | Granskad |
| quinoa-frukost | Quinoagröt med blåbär och hasselnötter | frukost | breakfast | 11,6 | — | Granskad |
| aggmuffins-spenat | Äggmuffins med fetaost och paprika | frukost | breakfast | 7,6 | — | Granskad |
| keso-paron | Keso med päron och rostade hasselnötter | frukost | breakfast | 10,8 | — | Granskad |
| hallon-smoothiebowl | Smoothieskål med hallon, banan och chia | frukost | breakfast | 8 | — | Granskad |
| svartbonsburgare | Svartbönsburgare med avokado | vegetariskt | dinner | 16,4 | — | Granskad |

## 6. Festmiddagar, förrätter och brunch

| Slug | Namn | Kategori | Måltid | Poäng/portion | Lättare poäng/portion | Bild |
|---|---|---|---|---:|---:|---|
| beef-wellington | Beef Wellington med svamp och egen smördeg | vardag | dinner | 24,9 | — | Granskad |
| pilgrimsmusslor-artor | Pilgrimsmusslor med ärtpuré och brynt smör | fisk | any | 7,9 | — | Granskad |
| pilgrimsmusslor-blomkal | Pilgrimsmusslor med blomkålskräm och hasselnötter | fisk | any | 9,6 | 6,7 | Granskad |
| lammracks-orter | Örtbakade lammracks med rostade morötter | vardag | dinner | 15,3 | — | Granskad |
| hjortfile-palsternacka | Hjortfilé med palsternackspuré och blåbärssky | vardag | dinner | 14,3 | — | Granskad |
| anka-betor | Ankbröst med rostade rödbetor och valnötter | sallad | dinner | 13 | — | Granskad |
| oxfile-gorgonzola | Oxfilé med gorgonzolasås och rostad potatis | vardag | dinner | 22,8 | 17,8 | Granskad |
| hummergratinerad | Parmesangratinerad hummer i portionsform | fisk | any | 7,5 | 5,7 | Granskad |
| kraftsoppa-fankal | Kräftsoppa med fänkål och dill | soppa | dinner | 11,6 | 8,4 | Granskad |
| skaldjursrisotto | Saffransrisotto med räkor och musslor | fisk | dinner | 14,2 | — | Granskad |
| skaldjurspasta-chili | Spaghetti med kräftor, räkor och chili | fisk | dinner | 13,7 | — | Granskad |
| toast-skagen-avokado | Toast Skagen med avokado och rom | buffe | any | 13,4 | 9,8 | Granskad |
| blinier-rom | Boveteblinier med rom och rödlök | buffe | any | 10,7 | 6,3 | Granskad |
| laxrullar-pepparrot | Laxrullar med pepparrot och dill | buffe | any | 7,9 | 4,7 | Granskad |
| chevre-toast | Chèvre chaud med valnötter och honung | buffe | any | 16 | — | Granskad |
| paron-skinka | Päronklyftor med lufttorkad skinka och parmesan | buffe | any | 7,9 | — | Granskad |
| ricotta-tomater | Vispad ricotta med rostade tomater | buffe | any | 14,7 | — | Granskad |
| agg-benedict | Ägg Benedict med skinka och hollandaise | frukost | breakfast | 20,9 | — | Granskad |
| agg-florentine | Ägg Florentine med spenat och hollandaise | frukost | breakfast | 20,4 | — | Granskad |
| french-toast-bar | French toast med mascarpone och bär | frukost | breakfast | 16,9 | 10,2 | Granskad |
| brunchpotatis-lax | Brunchpotatis med varmrökt lax och stekt ägg | frukost | breakfast | 11,9 | — | Granskad |
| brunchvaffla-rom | Frasvåffla med stenbitsrom och dill | frukost | breakfast | 14,9 | 8,9 | Granskad |
| croque-madame | Croque madame med béchamel och stekt ägg | frukost | breakfast | 18 | 14,2 | Granskad |
| fransk-loksoppa | Fransk löksoppa med ostgratinerat bröd | soppa | dinner | 13,5 | 9,2 | Granskad |
| svampbourguignon | Svamp bourguignon med potatispuré | vegetariskt | dinner | 12,3 | — | Granskad |

## Möjliga fortsättningsrätter

Målet på 150 rätter är uppnått. Följande idéer ligger utanför leveransen och kan tas upp om katalogen och matchningen kompletteras.

| Planerad rätt | Vad som återstår |
|---|---|
| Havskräftor med örtsmör | Verifiera en separat näringspost för havskräfta. |
| Tryffelrisotto | Hitta en verifierbar träff för tryffel eller tryffelolja. |
| Kimchijeon och kimchiris | Kimchi matchades som kimchisås. |
| Seitan med svartpeppar | Seitan saknade träff i matchningen. |
| Färska vietnamesiska rispappersrullar | Rispapper fanns i katalogen men gav ingen träff genom parsern. |
| Sjögrässallad med sesam | Sjögrässallad matchades som vanlig sallad. |
| Hirs med svartkål | Verifiera näringsrader för båda råvarorna. |

Även kapris bör granskas i matchningen. Namnet gav jasminris vid kontrollen. Recepten här använder gröna oliver där kapris annars hade passat.
