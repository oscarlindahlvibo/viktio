-- Fas 3: reference-data security, inactive proposal v2 and personal recipe corrections.
-- No historical diary or recipe snapshots are updated.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='point_engine_versions' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.point_engine_versions',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_point_engine_versions_insert ON point_engine_versions FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_point_engine_versions_update ON point_engine_versions FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_point_engine_versions_delete ON point_engine_versions FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='point_engine_rules' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.point_engine_rules',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_point_engine_rules_insert ON point_engine_rules FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_point_engine_rules_update ON point_engine_rules FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_point_engine_rules_delete ON point_engine_rules FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='zero_point_rules' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.zero_point_rules',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_zero_point_rules_insert ON zero_point_rules FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_zero_point_rules_update ON zero_point_rules FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_zero_point_rules_delete ON zero_point_rules FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='food_categories' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.food_categories',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_food_categories_insert ON food_categories FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_food_categories_update ON food_categories FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_food_categories_delete ON food_categories FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='food_sources' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.food_sources',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_food_sources_insert ON food_sources FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_food_sources_update ON food_sources FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_food_sources_delete ON food_sources FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='external_products' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.external_products',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_external_products_insert ON external_products FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_external_products_update ON external_products FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_external_products_delete ON external_products FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='recipe_sources' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.recipe_sources',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_recipe_sources_insert ON recipe_sources FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_recipe_sources_update ON recipe_sources FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_recipe_sources_delete ON recipe_sources FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='exercises' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.exercises',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_exercises_insert ON exercises FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_exercises_update ON exercises FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_exercises_delete ON exercises FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='app_settings' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.app_settings',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_app_settings_insert ON app_settings FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_app_settings_update ON app_settings FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_app_settings_delete ON app_settings FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='provider_cache' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.provider_cache',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_provider_cache_insert ON provider_cache FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY fas3_provider_cache_update ON provider_cache FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY fas3_provider_cache_delete ON provider_cache FOR DELETE TO authenticated USING (is_admin()) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='foods' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.foods',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_foods_insert ON foods FOR INSERT TO authenticated WITH CHECK ((is_admin() OR created_by=auth.uid()));
CREATE POLICY fas3_foods_update ON foods FOR UPDATE TO authenticated USING ((is_admin() OR created_by=auth.uid())) WITH CHECK ((is_admin() OR created_by=auth.uid()));
CREATE POLICY fas3_foods_delete ON foods FOR DELETE TO authenticated USING ((is_admin() OR created_by=auth.uid())) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='food_nutrition' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.food_nutrition',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_food_nutrition_insert ON food_nutrition FOR INSERT TO authenticated WITH CHECK ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid())));
CREATE POLICY fas3_food_nutrition_update ON food_nutrition FOR UPDATE TO authenticated USING ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid()))) WITH CHECK ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid())));
CREATE POLICY fas3_food_nutrition_delete ON food_nutrition FOR DELETE TO authenticated USING ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid()))) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='food_servings' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.food_servings',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_food_servings_insert ON food_servings FOR INSERT TO authenticated WITH CHECK ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid())));
CREATE POLICY fas3_food_servings_update ON food_servings FOR UPDATE TO authenticated USING ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid()))) WITH CHECK ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid())));
CREATE POLICY fas3_food_servings_delete ON food_servings FOR DELETE TO authenticated USING ((is_admin() OR EXISTS(SELECT 1 FROM foods f WHERE f.id=food_id AND f.created_by=auth.uid()))) ;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='ingredient_mappings' AND cmd <> 'SELECT'
  LOOP EXECUTE format('DROP POLICY %I ON public.ingredient_mappings',p.policyname); END LOOP;
END $$;
CREATE POLICY fas3_ingredient_mappings_insert ON ingredient_mappings FOR INSERT TO authenticated WITH CHECK (((user_id=auth.uid()) OR (user_id IS NULL AND is_admin())));
CREATE POLICY fas3_ingredient_mappings_update ON ingredient_mappings FOR UPDATE TO authenticated USING (((user_id=auth.uid()) OR (user_id IS NULL AND is_admin()))) WITH CHECK (((user_id=auth.uid()) OR (user_id IS NULL AND is_admin())));
CREATE POLICY fas3_ingredient_mappings_delete ON ingredient_mappings FOR DELETE TO authenticated USING (((user_id=auth.uid()) OR (user_id IS NULL AND is_admin()))) ;

ALTER TABLE foods ADD COLUMN IF NOT EXISTS name_en text;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS original_name text;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS canonical_food_id uuid REFERENCES foods(id);
ALTER TABLE food_nutrition ADD COLUMN IF NOT EXISTS added_sugar_g numeric;
-- Exact Swedish names only; candidates requiring semantic judgment are deliberately not merged.
CREATE INDEX IF NOT EXISTS foods_canonical_idx ON foods(canonical_food_id);
INSERT INTO food_sources(slug,name,license,license_url,attribution,homepage_url)
VALUES ('fineli','Fineli (THL)','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/',
 'Finnish Institute for Health and Welfare. (2019). Finnish food composition database Fineli. Release 20. [Dataset]. https://fineli.fi; Viktios poäng är egna beräkningar.',
 'https://fineli.fi/fineli/en/avoin-data'),
 ('matvaretabellen','Matvaretabellen','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/',
 'Matvaretabellen 2026. Mattilsynet. www.matvaretabellen.no; Viktios poäng är egna beräkningar.',
 'https://www.matvaretabellen.no')
ON CONFLICT(slug) DO UPDATE SET license=excluded.license,license_url=excluded.license_url,
 attribution=excluded.attribution,homepage_url=excluded.homepage_url;

INSERT INTO point_engine_versions(version,label,is_active) VALUES ('v2','V2 – förslag, kräver beslut',false)
ON CONFLICT(version) DO NOTHING;
INSERT INTO point_engine_rules(engine_version_id,rule_key,rule_value)
SELECT v.id,r.key,r.value FROM point_engine_versions v CROSS JOIN (VALUES
 ('calorie_weight',0.03),('protein_weight',-0.06),('fiber_weight',-0.08),
 ('sugar_weight',0.04),('added_sugar_weight',0.08),('saturated_fat_weight',0.07),
 ('fat_weight',0.018),('sodium_weight',0.0008),('min_points',0.1),('round_precision',1),
 ('vegetables_only_zero',1)) r(key,value) WHERE v.version='v2'
ON CONFLICT(engine_version_id,rule_key) DO NOTHING;
CREATE UNIQUE INDEX IF NOT EXISTS one_active_engine ON point_engine_versions(is_active) WHERE is_active;

CREATE OR REPLACE FUNCTION activate_engine_version(p_version text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT is_admin() THEN RAISE EXCEPTION 'Endast administratörer får aktivera en motor'; END IF;
 LOCK TABLE point_engine_versions IN EXCLUSIVE MODE;
 IF NOT EXISTS(SELECT 1 FROM point_engine_versions WHERE version=p_version) THEN RAISE EXCEPTION 'Okänd motorversion'; END IF;
 UPDATE point_engine_versions SET is_active=false WHERE is_active;
 UPDATE point_engine_versions SET is_active=true WHERE version=p_version;
END $$;
REVOKE ALL ON FUNCTION activate_engine_version(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION activate_engine_version(text) TO authenticated;

CREATE OR REPLACE FUNCTION food_points_100g_v(n food_nutrition,p_version text) RETURNS numeric
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 WITH r AS (SELECT rule_key,rule_value FROM point_engine_rules WHERE engine_version_id=
  (SELECT id FROM point_engine_versions WHERE version=p_version))
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM point_engine_versions WHERE version=p_version)
 OR n.kcal IS NULL OR n.per_amount IS NULL OR n.per_amount<=0 THEN NULL ELSE greatest(
 (n.kcal*coalesce((SELECT rule_value FROM r WHERE rule_key='calorie_weight'),.03)
 + coalesce(n.protein_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='protein_weight'),-.012)
 + coalesce(n.fiber_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='fiber_weight'),-.02)
 + coalesce(n.sugar_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='sugar_weight'),.04)
 + coalesce(n.added_sugar_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='added_sugar_weight'),0)
 + coalesce(n.saturated_fat_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='saturated_fat_weight'),.035)
 + coalesce(n.fat_g,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='fat_weight'),.018)
 + coalesce(n.sodium_mg,0)*coalesce((SELECT rule_value FROM r WHERE rule_key='sodium_weight'),.0008))*100/n.per_amount,
 coalesce((SELECT rule_value FROM r WHERE rule_key='min_points'),0)) END;
$$;
CREATE OR REPLACE FUNCTION food_points_100g(n food_nutrition) RETURNS numeric
LANGUAGE sql STABLE AS $$ SELECT food_points_100g_v(n,(SELECT version FROM point_engine_versions WHERE is_active)) $$;

CREATE OR REPLACE FUNCTION food_is_zero_v(f foods,p_version text) RETURNS boolean
LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT CASE WHEN p_version='v1' THEN f.zero_point ELSE
 coalesce((SELECT rule_value=1 FROM point_engine_rules r JOIN point_engine_versions v ON v.id=r.engine_version_id
 WHERE v.version=p_version AND rule_key='vegetables_only_zero'),false)
 AND f.zero_point AND coalesce((SELECT slug FROM food_categories WHERE id=f.category_id) IN ('gronsaker','svamp'),false)
 AND lower(f.name) !~ '(potatis|avokado|avocado|oliv)' END;
$$;
CREATE OR REPLACE FUNCTION food_score_v(p_food_id uuid,p_version text) RETURNS numeric
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT CASE WHEN food_is_zero_v(f,p_version) THEN 0
 WHEN p_version='v1' AND f.manual_points>=0 THEN f.manual_points
 ELSE food_points_100g_v(n,p_version) END
 FROM foods f LEFT JOIN LATERAL(SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id
 ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1)n ON true WHERE f.id=p_food_id;
$$;

ALTER TABLE ingredient_mappings DROP CONSTRAINT IF EXISTS ingredient_mappings_raw_text_food_id_key;
ALTER TABLE ingredient_mappings ADD COLUMN IF NOT EXISTS ingredient_id uuid REFERENCES recipe_ingredients(id) ON DELETE CASCADE;
-- Deduplicate legacy alternatives deterministically before enforcing one answer per user/text.
DELETE FROM ingredient_mappings a USING ingredient_mappings b WHERE a.user_id IS NOT DISTINCT FROM b.user_id
 AND a.ingredient_id IS NULL AND b.ingredient_id IS NULL
 AND a.raw_text=b.raw_text AND (a.created_at,a.id)<(b.created_at,b.id);

CREATE UNIQUE INDEX IF NOT EXISTS ingredient_mappings_global_text ON ingredient_mappings(raw_text) WHERE user_id IS NULL;
-- Row-specific corrections avoid changing another recipe with the same ingredient wording.
DROP INDEX IF EXISTS ingredient_mappings_user_text;
CREATE UNIQUE INDEX IF NOT EXISTS ingredient_mappings_user_row ON ingredient_mappings(user_id,ingredient_id) WHERE ingredient_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ingredient_mappings_user_text ON ingredient_mappings(user_id,raw_text) WHERE user_id IS NOT NULL AND ingredient_id IS NULL;

CREATE OR REPLACE FUNCTION save_ingredient_correction(p_ingredient_id uuid,p_food_id uuid,p_weight_g numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE i recipe_ingredients; BEGIN
 IF auth.uid() IS NULL OR p_weight_g IS NULL OR p_weight_g<=0 OR p_weight_g>100000 THEN RAISE EXCEPTION 'Ogiltig vikt eller användare'; END IF;
 SELECT ri.* INTO i FROM recipe_ingredients ri JOIN recipes r ON r.id=ri.recipe_id
 WHERE ri.id=p_ingredient_id AND (r.visibility='public' OR r.created_by=auth.uid());
 IF NOT FOUND THEN RAISE EXCEPTION 'Receptet får inte rättas'; END IF;
 INSERT INTO ingredient_mappings(user_id,ingredient_id,raw_text,food_id,weight_g)
 VALUES(auth.uid(),i.id,coalesce(i.raw_text,i.id::text),p_food_id,p_weight_g)
 ON CONFLICT(user_id,ingredient_id) WHERE ingredient_id IS NOT NULL DO UPDATE SET food_id=excluded.food_id,weight_g=excluded.weight_g;
END $$;

CREATE OR REPLACE FUNCTION recipe_points_for_user(p_recipe_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 WITH v AS(SELECT id,version FROM point_engine_versions WHERE is_active),
 lines AS(SELECT i.*,coalesce(m.food_id,i.food_id) selected_food,coalesce(m.weight_g,i.weight_g) selected_weight,
 (m.user_id=auth.uid()) IS TRUE corrected FROM recipe_ingredients i LEFT JOIN LATERAL(
 SELECT mm.* FROM ingredient_mappings mm WHERE
 (mm.ingredient_id=i.id OR (mm.ingredient_id IS NULL AND mm.raw_text=i.raw_text))
 AND (mm.user_id=auth.uid() OR mm.user_id IS NULL)
 ORDER BY (mm.user_id IS NOT NULL) DESC,(mm.ingredient_id IS NOT NULL) DESC,mm.created_at DESC,mm.id LIMIT 1)m ON true
 WHERE i.recipe_id=p_recipe_id),
 scored AS(SELECT l.*,f.name selected_name,round(food_score_v(l.selected_food,v.version)*l.selected_weight/100,coalesce((SELECT rule_value::int FROM point_engine_rules WHERE engine_version_id=v.id AND rule_key='round_precision'),1)) score,
 n.kcal*l.selected_weight/nullif(n.per_amount,0) energy,
 n.protein_g*l.selected_weight/nullif(n.per_amount,0) protein,
 n.carbohydrate_g*l.selected_weight/nullif(n.per_amount,0) carbs,
 n.fat_g*l.selected_weight/nullif(n.per_amount,0) fat,
 n.fiber_g*l.selected_weight/nullif(n.per_amount,0) fiber
 FROM lines l CROSS JOIN v LEFT JOIN foods f ON f.id=l.selected_food
 LEFT JOIN LATERAL(SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=l.selected_food
 ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1)n ON true)
 SELECT jsonb_build_object('engine_version_id',v.id,'version',v.version,
 'total_points',CASE WHEN count(*) FILTER(WHERE s.score IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE coalesce(sum(s.score),0) END,
 'kcal_per_serving',CASE WHEN count(*) FILTER(WHERE s.energy IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE sum(s.energy)/greatest(r.servings,1) END,
 'protein_per_serving',CASE WHEN count(*) FILTER(WHERE s.protein IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE sum(s.protein)/greatest(r.servings,1) END,
 'carbs_per_serving',CASE WHEN count(*) FILTER(WHERE s.carbs IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE sum(s.carbs)/greatest(r.servings,1) END,'fat_per_serving',CASE WHEN count(*) FILTER(WHERE s.fat IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE sum(s.fat)/greatest(r.servings,1) END,
 'fiber_per_serving',CASE WHEN count(*) FILTER(WHERE s.fiber IS NULL AND NOT(coalesce(s.selected_weight=0,false) AND s.confidence='high'))>0 THEN NULL ELSE sum(s.fiber)/greatest(r.servings,1) END,
 'ingredients',coalesce(jsonb_agg(jsonb_build_object('id',s.id,'food_id',s.selected_food,'food_name',s.selected_name,
 'weight_g',s.selected_weight,'points',s.score,'corrected',s.corrected)) FILTER(WHERE s.id IS NOT NULL),'[]'::jsonb))
 FROM recipes r CROSS JOIN v LEFT JOIN scored s ON true WHERE r.id=p_recipe_id GROUP BY r.id,v.id,v.version;
$$;
REVOKE ALL ON FUNCTION save_ingredient_correction(uuid,uuid,numeric),recipe_points_for_user(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION save_ingredient_correction(uuid,uuid,numeric),recipe_points_for_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION search_foods(p_query text, p_limit int DEFAULT 30)
RETURNS TABLE(id uuid, name text, brand text, barcode text, image_url text, package_size text,
  status text, zero_point boolean, kcal numeric, protein_g numeric,
  points_per_100g numeric, points_per_serving numeric, serving_size_g numeric,
  serving_description text, nutrition jsonb, source_version text, source_fetched_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
  SELECT f.id,f.name,f.brand,f.barcode,f.image_url,f.package_size,f.status,food_is_zero_v(f,(SELECT version FROM point_engine_versions WHERE is_active)),
    n.kcal*100/NULLIF(n.per_amount,0),n.protein_g*100/NULLIF(n.per_amount,0),
    round(p.points,1),round(p.points*COALESCE(f.serving_size_g,sv.amount_g,100)/100,1),
    COALESCE(f.serving_size_g,sv.amount_g,100),COALESCE(f.serving_description,sv.label),
    to_jsonb(n) || jsonb_build_object('food_category',(SELECT slug FROM food_categories WHERE id=f.category_id),'food_name',f.name),f.source_version,f.source_fetched_at
  FROM foods f LEFT JOIN food_sources s ON s.id=f.source_id
  LEFT JOIN LATERAL (SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id
    ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1) n ON true
  LEFT JOIN LATERAL (SELECT ss.* FROM food_servings ss WHERE ss.food_id=f.id ORDER BY ss.created_at,ss.id LIMIT 1) sv ON true
  CROSS JOIN LATERAL (SELECT food_score_v(f.id,(SELECT version FROM point_engine_versions WHERE is_active)) AS points) p
  WHERE f.canonical_food_id IS NULL AND length(trim(p_query))>=2 AND (f.name ILIKE '%' || replace(replace(replace(trim(p_query),'\','\\'),'%','\%'),'_','\_') || '%' OR f.name OPERATOR(extensions.%) trim(p_query))
  ORDER BY (lower(f.name)=lower(trim(p_query))) DESC,
    (strpos(' ' || regexp_replace(lower(f.name),'[^[:alnum:]]',' ','g'), ' ' || lower(trim(p_query)))>0) DESC,
    extensions.similarity(f.name,trim(p_query)) DESC,
    (f.status='verified') DESC, (s.slug IS DISTINCT FROM 'open_food_facts') DESC,f.name,f.id
  LIMIT GREATEST(0,LEAST(COALESCE(p_limit,30),100));
$$;


-- Atomically read version and coefficients from a single statement/snapshot.
CREATE OR REPLACE FUNCTION active_engine_config() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT jsonb_build_object('id',v.id,'version',v.version,'rules',
 (SELECT jsonb_object_agg(rule_key,rule_value) FROM point_engine_rules WHERE engine_version_id=v.id))
 FROM point_engine_versions v WHERE is_active;
$$;
GRANT EXECUTE ON FUNCTION active_engine_config() TO anon,authenticated;

CREATE OR REPLACE FUNCTION apply_ingredient_match(
  p_ingredient_id uuid,
  p_food_id uuid,
  p_amount numeric,
  p_unit text,
  p_weight_g numeric,
  p_confidence text
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  n food_nutrition%ROWTYPE;
  v_zero boolean;
  v_factor numeric;
  v_points numeric;
BEGIN
  IF p_food_id IS NULL THEN
    UPDATE recipe_ingredients SET
      food_id = NULL, amount = p_amount, unit = p_unit, weight_g = p_weight_g,
      kcal = 0, protein_g = 0, carbohydrate_g = 0, fat_g = 0, fiber_g = 0, points = 0,
      -- A confidence other than 'unmatched' marks a deliberately ignored seasoning.
      confidence = COALESCE(p_confidence, 'unmatched')
    WHERE id = p_ingredient_id;
    RETURN;
  END IF;

  SELECT * INTO n FROM food_nutrition WHERE food_id = p_food_id ORDER BY (per_amount=100 AND unit='g') DESC,created_at,id LIMIT 1;
  SELECT zero_point INTO v_zero FROM foods WHERE id = p_food_id;
  v_factor := COALESCE(p_weight_g, 0) / NULLIF(n.per_amount, 0);
  IF (SELECT version FROM point_engine_versions WHERE is_active)='v1' THEN
    v_points := CASE WHEN v_zero THEN 0 ELSE round(food_points_100g(n) * COALESCE(p_weight_g, 0) / 100, 1) END;
  ELSE
    v_points := round(food_score_v(p_food_id,(SELECT version FROM point_engine_versions WHERE is_active))*p_weight_g/100,1);
  END IF;

  UPDATE recipe_ingredients SET
    food_id = p_food_id,
    amount = p_amount,
    unit = p_unit,
    weight_g = p_weight_g,
    kcal = round(n.kcal * v_factor, 1),
    protein_g = round(n.protein_g * v_factor, 1),
    carbohydrate_g = round(n.carbohydrate_g * v_factor, 1),
    fat_g = round(n.fat_g * v_factor, 1),
    fiber_g = round(n.fiber_g * v_factor, 1),
    points = v_points,
    confidence = p_confidence
  WHERE id = p_ingredient_id;
END;
$$;

-- A service recalculation must derive points from the selected engine, not relabel old ingredient snapshots.
-- Personal mappings are deliberately excluded from this global cache.
CREATE OR REPLACE FUNCTION recalculate_recipe(p_recipe_id uuid) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$
 WITH v AS(SELECT id,version FROM point_engine_versions WHERE is_active),
 lines AS(SELECT i.*,coalesce(m.food_id,i.food_id) selected_food,coalesce(m.weight_g,i.weight_g) selected_weight
 FROM recipe_ingredients i LEFT JOIN LATERAL(
 SELECT mm.* FROM ingredient_mappings mm WHERE mm.user_id IS NULL
 AND (mm.ingredient_id=i.id OR (mm.ingredient_id IS NULL AND mm.raw_text=i.raw_text))
 ORDER BY (mm.ingredient_id IS NOT NULL) DESC,mm.created_at DESC,mm.id LIMIT 1)m ON true
 WHERE i.recipe_id=p_recipe_id),
 scored AS(SELECT l.*,round(food_score_v(l.selected_food,v.version)*l.selected_weight/100,
 coalesce((SELECT rule_value::int FROM point_engine_rules WHERE engine_version_id=v.id AND rule_key='round_precision'),1)) score,
 n.kcal*l.selected_weight/nullif(n.per_amount,0) energy,
 n.protein_g*l.selected_weight/nullif(n.per_amount,0) protein,
 n.carbohydrate_g*l.selected_weight/nullif(n.per_amount,0) carbs,
 n.fat_g*l.selected_weight/nullif(n.per_amount,0) fat,n.fiber_g*l.selected_weight/nullif(n.per_amount,0) fiber
 FROM lines l CROSS JOIN v LEFT JOIN LATERAL(SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=l.selected_food
 ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1)n ON true),
 totals AS(SELECT coalesce(sum(score),0) points,coalesce(sum(energy),0) energy,
 coalesce(sum(protein),0) protein,coalesce(sum(carbs),0) carbs,coalesce(sum(fat),0) fat,coalesce(sum(fiber),0) fiber,
 count(*) FILTER(WHERE (score IS NULL OR selected_weight<=0 OR (confidence='unmatched' AND selected_food=food_id))
 AND NOT(coalesce(selected_weight=0,false) AND confidence='high'))::int missing FROM scored)
 UPDATE recipes r SET total_points=t.points,unmatched_count=t.missing,
 kcal_per_serving=round(t.energy/greatest(r.servings,1),1),protein_per_serving=round(t.protein/greatest(r.servings,1),1),
 carbs_per_serving=round(t.carbs/greatest(r.servings,1),1),fat_per_serving=round(t.fat/greatest(r.servings,1),1),
 fiber_per_serving=round(t.fiber/greatest(r.servings,1),1),engine_version_id=v.id,updated_at=now()
 FROM totals t CROSS JOIN v WHERE r.id=p_recipe_id;
$$;
REVOKE ALL ON FUNCTION recalculate_recipe(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION recalculate_recipe(uuid) TO service_role;
