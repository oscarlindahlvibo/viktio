-- Source provenance. Existing rows deliberately retain unknown fetch dates/versions.
ALTER TABLE food_sources
  ADD COLUMN IF NOT EXISTS license text,
  ADD COLUMN IF NOT EXISTS license_url text,
  ADD COLUMN IF NOT EXISTS attribution text,
  ADD COLUMN IF NOT EXISTS homepage_url text,
  ADD COLUMN IF NOT EXISTS version text,
  ADD COLUMN IF NOT EXISTS imported_at timestamptz;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS source_version text,
  ADD COLUMN IF NOT EXISTS source_fetched_at timestamptz;
UPDATE food_sources SET license='CC BY 4.0', license_url='https://creativecommons.org/licenses/by/4.0/',
  attribution='Livsmedelsverket, Livsmedelsdatabasen. Ange databasversion när den är känd.',
  homepage_url='https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamne/livsmedelsdatabasen'
WHERE slug='livsmedelsverket';
UPDATE food_sources SET license='ODbL 1.0 (databas); DbCL 1.0 (innehåll)',
  license_url='https://opendatacommons.org/licenses/odbl/1-0/',
  attribution='Open Food Facts. Databas: ODbL 1.0. Innehåll: DbCL 1.0. Länka till produkten.',
  homepage_url='https://world.openfoodfacts.org'
WHERE slug='open_food_facts';
UPDATE food_sources SET license='Viktio egna uppgifter', attribution='Viktio, egna och ursprungliga seeduppgifter',
  homepage_url='https://viktio.vibogruppen.se', version=COALESCE(version, 'seed-v1') WHERE slug='viktio';

CREATE OR REPLACE FUNCTION food_source_info(p_food_id uuid)
RETURNS TABLE(food_id uuid, source_name text, license text, license_url text, attribution text,
  homepage_url text, source_version text, source_fetched_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
  SELECT f.id, s.name, s.license, s.license_url, s.attribution, s.homepage_url,
    f.source_version, f.source_fetched_at
  FROM foods f LEFT JOIN food_sources s ON s.id=f.source_id WHERE f.id=p_food_id;
$$;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE INDEX IF NOT EXISTS foods_name_trgm_idx ON foods USING gin(name extensions.gin_trgm_ops);
-- There is currently no name_sv/synonyms column in foods.
CREATE OR REPLACE FUNCTION search_foods(p_query text, p_limit int DEFAULT 30)
RETURNS TABLE(id uuid, name text, brand text, barcode text, image_url text, package_size text,
  status text, zero_point boolean, kcal numeric, protein_g numeric,
  points_per_100g numeric, points_per_serving numeric, serving_size_g numeric,
  serving_description text, nutrition jsonb, source_version text, source_fetched_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
  SELECT f.id,f.name,f.brand,f.barcode,f.image_url,f.package_size,f.status,f.zero_point,
    n.kcal*100/NULLIF(n.per_amount,0),n.protein_g*100/NULLIF(n.per_amount,0),
    p.points,round(p.points*COALESCE(f.serving_size_g,sv.amount_g,100)/100,1),
    COALESCE(f.serving_size_g,sv.amount_g,100),COALESCE(f.serving_description,sv.label),
    to_jsonb(n),f.source_version,f.source_fetched_at
  FROM foods f LEFT JOIN food_sources s ON s.id=f.source_id
  LEFT JOIN LATERAL (SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id
    ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1) n ON true
  LEFT JOIN LATERAL (SELECT ss.* FROM food_servings ss WHERE ss.food_id=f.id ORDER BY ss.created_at,ss.id LIMIT 1) sv ON true
  CROSS JOIN LATERAL (SELECT CASE WHEN f.zero_point THEN 0 WHEN f.manual_points>=0 THEN f.manual_points
    ELSE round(food_points_100g(n),1) END AS points) p
  WHERE length(trim(p_query))>=2 AND (f.name ILIKE '%' || replace(replace(replace(trim(p_query),'\','\\'),'%','\%'),'_','\_') || '%' OR f.name OPERATOR(extensions.%) trim(p_query))
  ORDER BY (lower(f.name)=lower(trim(p_query))) DESC,
    (strpos(' ' || regexp_replace(lower(f.name),'[^[:alnum:]]',' ','g'), ' ' || lower(trim(p_query)))>0) DESC,
    extensions.similarity(f.name,trim(p_query)) DESC,
    (f.status='verified') DESC, (s.slug IS DISTINCT FROM 'open_food_facts') DESC,f.name,f.id
  LIMIT GREATEST(0,LEAST(COALESCE(p_limit,30),100));
$$;

CREATE TABLE IF NOT EXISTS food_favorites (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  food_id uuid REFERENCES foods(id) ON DELETE CASCADE,
  recipe_id uuid REFERENCES recipes(id) ON DELETE CASCADE,
  saved_meal_id uuid REFERENCES saved_meals(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(food_id,recipe_id,saved_meal_id)=1)
);
CREATE UNIQUE INDEX IF NOT EXISTS food_favorites_food_unique ON food_favorites(user_id,food_id) WHERE food_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS food_favorites_recipe_unique ON food_favorites(user_id,recipe_id) WHERE recipe_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS food_favorites_meal_unique ON food_favorites(user_id,saved_meal_id) WHERE saved_meal_id IS NOT NULL;
ALTER TABLE food_favorites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS favorites_select ON food_favorites;
CREATE POLICY favorites_select ON food_favorites FOR SELECT TO authenticated USING(user_id=auth.uid());
DROP POLICY IF EXISTS favorites_insert ON food_favorites;
CREATE POLICY favorites_insert ON food_favorites FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid()
  AND (recipe_id IS NULL OR EXISTS(SELECT 1 FROM recipes r WHERE r.id=recipe_id))
  AND (saved_meal_id IS NULL OR EXISTS(SELECT 1 FROM saved_meals m WHERE m.id=saved_meal_id AND m.user_id=auth.uid())));
DROP POLICY IF EXISTS favorites_delete ON food_favorites;
CREATE POLICY favorites_delete ON food_favorites FOR DELETE TO authenticated USING(user_id=auth.uid());
GRANT SELECT,INSERT,DELETE ON food_favorites TO authenticated;

CREATE OR REPLACE FUNCTION recent_foods(p_limit int DEFAULT 20)
RETURNS SETOF food_log LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
  SELECT (x.entry).* FROM (
    SELECT DISTINCT ON (l.food_id,l.recipe_id) l AS entry,l.logged_at,l.created_at,l.id
    FROM food_log l WHERE l.user_id=auth.uid() AND (l.food_id IS NOT NULL OR l.recipe_id IS NOT NULL)
    ORDER BY l.food_id,l.recipe_id,l.logged_at DESC,l.created_at DESC,l.id DESC
  ) x ORDER BY x.logged_at DESC,x.created_at DESC,x.id DESC
  LIMIT GREATEST(0,LEAST(COALESCE(p_limit,20),100));
$$;
-- Per source row and destination: overlapping all-meal/single-meal retries are deduplicated too.
CREATE TABLE IF NOT EXISTS food_log_copy_requests (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  source_log_id uuid NOT NULL REFERENCES food_log(id) ON DELETE CASCADE,
  target_date date NOT NULL, copied_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(user_id,source_log_id,target_date)
);
ALTER TABLE food_log_copy_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS copy_requests_own ON food_log_copy_requests;
CREATE POLICY copy_requests_own ON food_log_copy_requests TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
GRANT SELECT,INSERT,UPDATE ON food_log_copy_requests TO authenticated;
CREATE OR REPLACE FUNCTION copy_food_log(p_from date,p_to date,p_meal text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE copied integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inloggning krävs'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from=p_to THEN RAISE EXCEPTION 'Välj två olika datum'; END IF;
  IF p_meal IS NOT NULL AND p_meal NOT IN ('breakfast','lunch','dinner','snack') THEN RAISE EXCEPTION 'Ogiltig måltid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,11));
  WITH eligible AS (
    INSERT INTO food_log_copy_requests(user_id,source_log_id,target_date)
    SELECT auth.uid(),l.id,p_to FROM food_log l
    WHERE l.user_id=auth.uid() AND l.logged_at=p_from AND (p_meal IS NULL OR l.meal_type=p_meal)
    ON CONFLICT(user_id,source_log_id,target_date) DO UPDATE SET copied_at=clock_timestamp()
      WHERE food_log_copy_requests.copied_at < clock_timestamp()-interval '10 seconds'
    RETURNING source_log_id
  )
  INSERT INTO food_log(user_id,food_id,recipe_id,saved_meal_id,name,meal_type,quantity,unit,weight_g,
    kcal,protein_g,carbohydrate_g,fat_g,fiber_g,points,engine_version_id,nutrition_snapshot,logged_at)
  SELECT auth.uid(),l.food_id,l.recipe_id,l.saved_meal_id,l.name,l.meal_type,l.quantity,l.unit,l.weight_g,
    l.kcal,l.protein_g,l.carbohydrate_g,l.fat_g,l.fiber_g,l.points,l.engine_version_id,l.nutrition_snapshot,p_to
  FROM food_log l JOIN eligible e ON e.source_log_id=l.id WHERE l.user_id=auth.uid();
  GET DIAGNOSTICS copied=ROW_COUNT;
  RETURN copied;
END;
$$;
REVOKE ALL ON FUNCTION food_source_info(uuid),search_foods(text,int),recent_foods(int),copy_food_log(date,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION food_source_info(uuid),search_foods(text,int) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION recent_foods(int),copy_food_log(date,date,text) TO authenticated;
