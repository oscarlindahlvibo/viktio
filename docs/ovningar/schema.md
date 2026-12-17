# Övningsdata

Varje fil i `data/exercises` beskriver en övning. Filnamnet följer `<slug>.json`. En publicerad slug är permanent eftersom träningsprogram och loggade set använder den.

| Fält | Format |
| --- | --- |
| `slug` | Unik identifierare med gemena ASCII-bokstäver, siffror och enkla bindestreck. |
| `name`, `muscle_group` | Svenskt visningsnamn och övergripande muskelgrupp för filtrering. |
| `category` | `strength`, `core`, `hiit`, `cardio` eller `mobility`. |
| `primary_muscles`, `secondary_muscles` | Listor med svenska muskelnamn. Primärlistan har minst ett värde. |
| `equipment` | Lista över svenska utrustningsetiketter. `Ingen utrustning` används ensam. Katalogen lagrar listan i den befintliga textkolumnen med avgränsaren ` / `. |
| `location` | `home`, `gym`, `both` eller `outdoors`. `both` ingår i filtren Hemma och Gym. |
| `level` | `beginner`, `intermediate` eller `advanced`. |
| `met`, `met_code` | Positivt MET-värde och femsiffrig aktivitetskod. Båda är `null` där en rimlig referens saknas. |
| `description` | En kort svensk mening. |
| `instructions` | Tre till sex svenska steg i ordningsföljd. |
| `common_mistakes` | Två till tre svenska exempel på vanliga misstag. |
| `easier_variant`, `harder_variant` | `slug:<slug>` för en övning i biblioteket. Övriga varianter är kort svensk text. |
| `source_exercise_id` | Övningens ID i Free Exercise DB på den granskade revisionen. `null` används för egna poster och övningar utan direkt motsvarighet. |
| `images`, `image_source`, `image_license` | Bildlistan är tom i 0018 och metadata är `null`. Vid en separat licensierad bildleverans används startbild före slutbild och båda metadatafälten fylls i. |

MET är referensvärden för jämförbara aktiviteter i 2024 Adult Compendium of Physical Activities. Många enskilda styrkeövningar delar koden för ett allmänt styrkepass eftersom källan grupperar dem. Uppskattningen varierar med bland annat ansträngning och tempo. `met_code` och `source_exercise_id` finns i JSON-filerna för spårbarhet. [Conditioning Exercise](https://pacompendium.com/conditioning-exercise/) · [Bicycling](https://pacompendium.com/bicycling/) · [Walking](https://pacompendium.com/walking/) · [Running](https://pacompendium.com/running/) · [Sports](https://pacompendium.com/sports/)

Migration 0018 är en fast ögonblicksbild av katalogen. Under granskningen kan SQL återskapas från projektets rot med följande kommando. Efter driftsättning hanteras katalogändringar i en ny migration.

```sh
node scripts/exercises/generate-migration.mjs > supabase/migrations/20261220200000_0018_ovningar.sql
```

[Licens och bildrättigheter](licens.md)
