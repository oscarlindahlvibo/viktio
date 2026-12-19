-- 0036: a food without a fiber value no longer stops ingredient matching. Missing fiber counts as 0,
-- like missing secondary fields in the points engine. Same function as before otherwise.
CREATE OR REPLACE FUNCTION public.apply_ingredient_match(p_ingredient_id uuid, p_food_id uuid, p_amount numeric, p_unit text, p_weight_g numeric, p_confidence text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
    fiber_g = round(COALESCE(n.fiber_g, 0) * v_factor, 1),
    points = v_points,
    confidence = p_confidence
  WHERE id = p_ingredient_id;
END;
$function$
;
