ALTER TABLE public.meal_plan_items
  ADD COLUMN IF NOT EXISTS saved_meal_id uuid REFERENCES public.saved_meals(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS diary_rows jsonb
    CHECK (jsonb_typeof(diary_rows) = 'array'),
  ADD COLUMN IF NOT EXISTS copied_from uuid;

CREATE UNIQUE INDEX IF NOT EXISTS meal_plan_items_copy_once
  ON public.meal_plan_items (meal_plan_id, copied_from);

ALTER TABLE public.shopping_lists
  ADD COLUMN IF NOT EXISTS meal_plan_id uuid REFERENCES public.meal_plans(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS shopping_lists_plan_unique
  ON public.shopping_lists (meal_plan_id);

-- The link is optional for older lists. Only the owner of the week can attach a list to it.
DROP POLICY IF EXISTS shopping_lists_own_plan ON public.shopping_lists;
CREATE POLICY shopping_lists_own_plan ON public.shopping_lists
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (meal_plan_id IS NULL OR EXISTS (
    SELECT 1 FROM public.meal_plans p WHERE p.id = meal_plan_id AND p.user_id = auth.uid()
  ))
  WITH CHECK (meal_plan_id IS NULL OR EXISTS (
    SELECT 1 FROM public.meal_plans p WHERE p.id = meal_plan_id AND p.user_id = auth.uid()
  ));

ALTER TABLE public.shopping_list_items ADD COLUMN IF NOT EXISTS ingredient_key text;
CREATE UNIQUE INDEX IF NOT EXISTS shopping_list_items_ingredient_unique
  ON public.shopping_list_items (shopping_list_id, ingredient_key);

CREATE OR REPLACE FUNCTION public.log_meal_plan_item(p_item uuid, p_today date)
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  planned record;
BEGIN
  SELECT i.diary_rows, i.meal_type, p.week_start + i.day_of_week AS log_date
    INTO planned
    FROM public.meal_plan_items i JOIN public.meal_plans p ON p.id = i.meal_plan_id
    WHERE i.id = p_item AND p.user_id = auth.uid()
    FOR SHARE OF i, p;

  IF NOT FOUND OR planned.diary_rows IS NULL OR planned.log_date > p_today OR p_today IS NULL THEN
    RAISE EXCEPTION 'Planraden kan inte loggas';
  END IF;

  -- Stable per-item IDs give repeated and concurrent requests the same diary result.
  RETURN QUERY
  INSERT INTO public.food_log (
    id, user_id, food_id, recipe_id, saved_meal_id, name, meal_type, quantity, unit, weight_g,
    kcal, protein_g, carbohydrate_g, fat_g, fiber_g, points, engine_version_id, nutrition_snapshot, logged_at
  )
  SELECT md5(p_item::text || ':' || e.ordinality)::uuid, auth.uid(), f.id, r.id, s.id,
    row.name, planned.meal_type, row.quantity, row.unit, row.weight_g, row.kcal,
    row.protein_g, row.carbohydrate_g, row.fat_g, row.fiber_g, row.points,
    row.engine_version_id, row.nutrition_snapshot, planned.log_date
  FROM jsonb_array_elements(planned.diary_rows) WITH ORDINALITY AS e(value, ordinality)
  CROSS JOIN LATERAL jsonb_populate_record(NULL::public.food_log, e.value) AS row
  LEFT JOIN public.foods f ON f.id = row.food_id
  LEFT JOIN public.recipes r ON r.id = row.recipe_id
  LEFT JOIN public.saved_meals s ON s.id = row.saved_meal_id AND s.user_id = auth.uid()
  ON CONFLICT (id) DO NOTHING
  RETURNING food_log.id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_meal_plan_item(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_meal_plan_item(uuid, date) TO authenticated;
