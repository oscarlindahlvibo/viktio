-- Phase 1: private imports, recipe access, point parity and incomplete nutrition.
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public'
  CHECK (visibility IN ('public', 'private', 'hidden'));
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS unmatched_count integer NOT NULL DEFAULT 0;

UPDATE recipes SET visibility = 'private'
WHERE status = 'imported' AND created_by IS NOT NULL AND visibility = 'public';
UPDATE recipes SET visibility = 'hidden'
WHERE source_url ILIKE '%koket.se%' OR source_name = 'Köket.se';

DROP POLICY IF EXISTS read_recipes ON recipes;
CREATE POLICY read_recipes ON recipes FOR SELECT TO anon USING (visibility = 'public');
DROP POLICY IF EXISTS read_recipes_authenticated ON recipes;
CREATE POLICY read_recipes_authenticated ON recipes FOR SELECT TO authenticated
  USING (visibility = 'public' OR created_by = auth.uid() OR is_admin());
DROP POLICY IF EXISTS read_recipe_ingredients ON recipe_ingredients;
CREATE POLICY read_recipe_ingredients ON recipe_ingredients FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id));

-- Reassert 0006 ownership checks, including WITH CHECK to prevent ownership transfer.
DROP POLICY IF EXISTS "insert_recipes" ON recipes;
CREATE POLICY "insert_recipes" ON recipes FOR INSERT
  TO authenticated WITH CHECK (created_by = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "update_recipes" ON recipes;
CREATE POLICY "update_recipes" ON recipes FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid() OR is_admin())
  WITH CHECK (created_by = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "delete_recipes_owner" ON recipes;
CREATE POLICY "delete_recipes_owner" ON recipes FOR DELETE
  TO authenticated USING (created_by = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "insert_recipe_ingredients" ON recipe_ingredients;
CREATE POLICY "insert_recipe_ingredients" ON recipe_ingredients FOR INSERT
  TO authenticated WITH CHECK (
    is_admin() OR EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid())
  );

DROP POLICY IF EXISTS "update_recipe_ingredients" ON recipe_ingredients;
CREATE POLICY "update_recipe_ingredients" ON recipe_ingredients FOR UPDATE
  TO authenticated
  USING (is_admin() OR EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid()))
  WITH CHECK (is_admin() OR EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid()));

DROP POLICY IF EXISTS "delete_recipe_ingredients" ON recipe_ingredients;
CREATE POLICY "delete_recipe_ingredients" ON recipe_ingredients FOR DELETE
  TO authenticated USING (
    is_admin() OR EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid())
  );

-- Saved recipe links also respect visibility; private diary/plan snapshots remain owner-only.
DROP POLICY IF EXISTS select_own_user_recipes ON user_recipes;
CREATE POLICY select_own_user_recipes ON user_recipes FOR SELECT TO authenticated
  USING ((user_id = auth.uid() OR is_admin()) AND EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id));
DROP POLICY IF EXISTS insert_own_user_recipes ON user_recipes;
CREATE POLICY insert_own_user_recipes ON user_recipes FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid() OR is_admin()) AND EXISTS (SELECT 1 FROM recipes r WHERE r.id = recipe_id));

CREATE OR REPLACE FUNCTION n_or(p_value numeric, p_default numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT COALESCE(p_value, p_default) $$;

CREATE OR REPLACE FUNCTION food_points_100g(n food_nutrition)
RETURNS numeric
LANGUAGE sql STABLE
AS $$
  WITH r AS (
    SELECT rule_key, rule_value FROM point_engine_rules
    WHERE engine_version_id = (SELECT id FROM point_engine_versions WHERE is_active LIMIT 1)
  )
  -- Unknown energy means unknown points. Other missing nutrients count as 0, like src/lib/points.ts.
  SELECT CASE WHEN n.kcal IS NULL OR n.per_amount IS NULL OR n.per_amount <= 0
    THEN NULL ELSE GREATEST(
      (n.kcal * n_or((SELECT rule_value FROM r WHERE rule_key = 'calorie_weight'), 0.03)
     + COALESCE(n.protein_g, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'protein_weight'), -0.012)
     + COALESCE(n.sugar_g, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'sugar_weight'), 0.04)
     + COALESCE(n.saturated_fat_g, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'saturated_fat_weight'), 0.035)
     + COALESCE(n.fat_g, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'fat_weight'), 0.018)
     + COALESCE(n.fiber_g, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'fiber_weight'), -0.02)
     + COALESCE(n.sodium_mg, 0) * n_or((SELECT rule_value FROM r WHERE rule_key = 'sodium_weight'), 0.0008))
     * 100 / NULLIF(n.per_amount, 0),
    n_or((SELECT rule_value FROM r WHERE rule_key = 'min_points'), 0)) END;
$$;

CREATE OR REPLACE FUNCTION recalculate_recipe(p_recipe_id uuid)
RETURNS void
LANGUAGE sql
AS $$
  UPDATE recipes r SET
    total_points = t.points,
    unmatched_count = t.unmatched_count,
    kcal_per_serving = round(t.kcal / r.servings, 1),
    protein_per_serving = round(t.protein / r.servings, 1),
    carbs_per_serving = round(t.carbs / r.servings, 1),
    fat_per_serving = round(t.fat / r.servings, 1),
    fiber_per_serving = round(t.fiber / r.servings, 1),
    engine_version_id = (SELECT id FROM point_engine_versions WHERE is_active LIMIT 1),
    updated_at = now()
  FROM (
    SELECT COALESCE(sum(points), 0) AS points, COALESCE(sum(kcal), 0) AS kcal,
      COALESCE(sum(protein_g), 0) AS protein, COALESCE(sum(carbohydrate_g), 0) AS carbs,
      count(*) FILTER (WHERE (food_id IS NULL OR weight_g IS NULL OR weight_g <= 0 OR confidence = 'unmatched')
        AND NOT (COALESCE(weight_g = 0, false) AND confidence = 'high'))::integer AS unmatched_count,
      COALESCE(sum(fat_g), 0) AS fat, COALESCE(sum(fiber_g), 0) AS fiber
    FROM recipe_ingredients WHERE recipe_id = p_recipe_id
  ) t
  WHERE r.id = p_recipe_id;
$$;

REVOKE EXECUTE ON FUNCTION recalculate_recipe(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION recalculate_recipe(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION apply_ingredient_match(uuid, uuid, numeric, text, numeric, text) TO service_role;

-- Missing source values must be representable. Existing historical zeros cannot be reconstructed.
ALTER TABLE food_nutrition ALTER COLUMN kcal DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN kcal DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN protein_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN protein_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN carbohydrate_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN carbohydrate_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN sugar_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN sugar_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN fat_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN fat_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN saturated_fat_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN saturated_fat_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN fiber_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN fiber_g DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN sodium_mg DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN sodium_mg DROP DEFAULT;
ALTER TABLE food_nutrition ALTER COLUMN salt_g DROP NOT NULL;
ALTER TABLE food_nutrition ALTER COLUMN salt_g DROP DEFAULT;
