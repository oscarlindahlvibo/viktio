-- 0020: julbordstillbehör och smårätter får egen kategori, efterrätter flyttas till bakat och gröt till frukost.
-- Matchar data/recipes/dishes.json. Taggen på plats 1 är kategorin, enligt 0017.
UPDATE public.recipes SET category='buffe', tags=CASE WHEN tags IS NULL OR cardinality(tags)=0 THEN tags ELSE array_replace(tags, tags[1], 'buffe') END
 WHERE slug IN ('rakmacka','rakmacka-lattare','skagenrora-toast','skagenrora-toast-lattare','smorgastarta','smorgastarta-lattare','gubbrora','gubbrora-lattare','sillsallad','sillsallad-lattare','rodbetssallad','rodbetssallad-lattare','potatissallad','potatissallad-lattare','coleslaw','coleslaw-lattare','julskinka','julskinka-lattare','prinskorv','prinskorv-lattare','rodkal','rodkal-lattare','brunkal','brunkal-lattare','gronkal','gronkal-lattare','agghalvor-rakor','agghalvor-rakor-lattare','gravlax','gravlax-lattare');
UPDATE public.recipes SET category='frukost', tags=CASE WHEN tags IS NULL OR cardinality(tags)=0 THEN tags ELSE array_replace(tags, tags[1], 'frukost') END
 WHERE slug IN ('risgrynsgrot','risgrynsgrot-lattare','mannagrynsgrot','mannagrynsgrot-lattare');
UPDATE public.recipes SET category='bakat', tags=CASE WHEN tags IS NULL OR cardinality(tags)=0 THEN tags ELSE array_replace(tags, tags[1], 'bakat') END
 WHERE slug IN ('vafflor','vafflor-lattare','ostkaka','ostkaka-lattare','pannkakstarta','pannkakstarta-lattare');
