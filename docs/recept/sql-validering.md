# SQL-validering 0017

- 0001–0016 i ordning; 0017 i två separata transaktioner; 15 äldre recept och deras ingredienser oförändrade; stabila nya rader och UUID:n
- 382 recept, 182 variantkopplingar, gemensamma bildadresser, källa/status/synlighet, steg, sammanfattningar, unik slug och variant-check
- Publik bucket och anonym recept-/objektläsning; INSERT/UPDATE/DELETE samt flytt in i media nekas för anon/authenticated även med bred äldre policy; service_role kan skriva/ändra/radera
- Befintlig privat media-bucket avbryter med tydligt fel i stället för att exponera äldre innehåll
- SQL apply_ingredient_match + recalculate_recipe med verklig sparad katalognäring (SLV och Viktio): 3879 ingrediensrader, alla 382 recept, 0 omatchade; poängsummering och fem näringsfält mot TypeScript-rapporten
- Extra återkörning efter lokal matchning bevarar beräkningar, matchade vikter, UUID:n och personlig ingrediensrättning

PGlite med riktig pg_trgm. Stubbar: Supabase-roller, auth.users/auth.uid(), storage.buckets/storage.objects och API-standardgrants. Lagringsobjektens RLS körs på riktigt i PostgreSQL; Storage HTTP/uppladdning, Deno och flera samtidiga databassessioner ingår inte. Endast minnesdatabas användes.
