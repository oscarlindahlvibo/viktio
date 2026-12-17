-- 0021: fyra äldre seedrecept har samma namn som nya katalogrecept. De döljs i stället för att raderas,
-- så att länkar från en eventuell dagbok fortfarande fungerar för administratörer.
UPDATE public.recipes SET visibility='hidden'
 WHERE slug IS NULL AND created_by IS NULL
   AND name IN ('Havregrynsgröt med bär','Räksmörgås','Röd linssoppa','Tonfisksallad')
   AND EXISTS (SELECT 1 FROM public.recipes n WHERE n.slug IS NOT NULL AND n.name=recipes.name);
