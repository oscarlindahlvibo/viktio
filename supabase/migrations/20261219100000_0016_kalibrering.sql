-- 0016: calibrated v2 stays inactive until an explicit admin activation.
ALTER TABLE food_nutrition ADD COLUMN IF NOT EXISTS food_category text;
ALTER TABLE food_nutrition ADD COLUMN IF NOT EXISTS food_name text;
INSERT INTO point_engine_rules(engine_version_id,rule_key,rule_value)
SELECT id,k,v FROM point_engine_versions CROSS JOIN (VALUES
 ('protein_weight',-0.10),('fiber_weight',-0.12),('budget_per_kcal',0.027),('budget_kcal_floor',1500)
) r(k,v) WHERE version='v2'
ON CONFLICT(engine_version_id,rule_key) DO UPDATE SET rule_value=excluded.rule_value;
UPDATE point_engine_versions SET label='V2 – kalibrerad' WHERE version='v2';

CREATE OR REPLACE FUNCTION calibrate_v2(raw numeric,kcal numeric,protein numeric,fat numeric,category text DEFAULT '',name text DEFAULT '')
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE lo numeric; hi numeric; adjusted numeric;
BEGIN
 IF kcal IS NULL THEN RETURN NULL; END IF;
 IF kcal<5 THEN RETURN 0; END IF;
 IF category IN ('gronsaker','svamp') AND lower(name) !~ '(potatis|avokado|avocado|oliv)' THEN RETURN 0; END IF;
 IF category='frukt' THEN lo:=.3;hi:=1.5;
 ELSIF category IN ('kycklingbrost','kalkonbrost','agg','baljvaxter','mejeri_latt') THEN lo:=.5;hi:=2.5;
 ELSIF category='fisk' THEN IF fat>=8 THEN lo:=2.5;hi:=4.5; ELSE lo:=.5;hi:=2.5; END IF;
 ELSIF category='potatis' OR (category IN ('pasta_ris','spannmal') AND kcal<180) THEN lo:=2;hi:=4;
 ELSIF category IN ('kott','flask') THEN lo:=4;hi:=8;
 ELSIF category IN ('brod','spannmal') THEN lo:=6;hi:=10;
 ELSIF category='mejeri' THEN IF fat>=60 THEN lo:=22;hi:=30; ELSIF fat>=8 THEN lo:=8;hi:=12; ELSE lo:=.5;hi:=2.5; END IF;
 ELSIF category IN ('sotsaker','snacks') THEN lo:=14;hi:=20;
 ELSIF category='fett_olja' OR (category='sas_dressing' AND fat>=60) THEN lo:=22;hi:=30;
 ELSIF category='drycker' THEN lo:=2;hi:=3;
 END IF;
 adjusted:=greatest(raw,CASE WHEN category='snabbmat' THEN kcal*.036 ELSE 0 END,CASE WHEN kcal>=350 THEN greatest(kcal*.025,CASE WHEN protein>=20 THEN 14 ELSE 0 END) ELSE .1 END);
 IF lo IS NOT NULL THEN RETURN least(hi,greatest(lo,adjusted)); END IF;
 RETURN adjusted;
END $$;
CREATE OR REPLACE FUNCTION food_points_raw_100g_v(n food_nutrition,p_version text) RETURNS numeric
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

CREATE OR REPLACE FUNCTION food_v2_points(n food_nutrition,category text DEFAULT '',name text DEFAULT '')
RETURNS numeric LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT CASE WHEN category IN ('gronsaker','svamp') AND lower(coalesce(name,'')) !~ '(potatis|avokado|avocado|oliv)' THEN 0
 WHEN n.per_amount>0 THEN calibrate_v2(food_points_raw_100g_v(n,'v2'),n.kcal*100/n.per_amount,
 coalesce(n.protein_g,0)*100/n.per_amount,coalesce(n.fat_g,0)*100/n.per_amount,category,name) ELSE NULL END
$$;
CREATE OR REPLACE FUNCTION food_points_100g_v(n food_nutrition,p_version text) RETURNS numeric
LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT CASE WHEN p_version='v2' THEN food_v2_points(n,coalesce(n.food_category,''),coalesce(n.food_name,'')) ELSE food_points_raw_100g_v(n,p_version) END
$$;
CREATE OR REPLACE FUNCTION food_is_zero_v(f foods,p_version text) RETURNS boolean
LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT CASE WHEN p_version='v1' THEN f.zero_point ELSE
 coalesce((SELECT slug FROM food_categories WHERE id=f.category_id) IN ('gronsaker','svamp'),false)
 AND lower(f.name) !~ '(potatis|avokado|avocado|oliv)' END
$$;
CREATE OR REPLACE FUNCTION food_score_v(p_food_id uuid,p_version text) RETURNS numeric
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT CASE WHEN food_is_zero_v(f,p_version) THEN 0
 WHEN p_version='v1' AND f.manual_points>=0 THEN f.manual_points
 WHEN p_version='v2' THEN food_v2_points(n,(SELECT slug FROM food_categories WHERE id=f.category_id),f.name)
 ELSE food_points_100g_v(n,p_version) END
 FROM foods f LEFT JOIN LATERAL(SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id
 ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1)n ON true WHERE f.id=p_food_id
$$;
CREATE OR REPLACE FUNCTION daily_points_for_version(kcal numeric,version text) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE WHEN version='v2' THEN round(greatest(1500,kcal)*.027)
 ELSE least(60,greatest(23,round(greatest(1500,kcal)*.75*.03))) END
$$;
-- Rebuild a NEW snapshot using the caller's personal recipe corrections.
-- Historical diary rows never pass through this function during activation.
CREATE OR REPLACE FUNCTION current_diary_values(row_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE n food_nutrition; f foods; r recipes; personal jsonb; weight numeric;
 version text; engine uuid; quantity numeric; result jsonb;
BEGIN
 SELECT v.version,v.id INTO version,engine FROM point_engine_versions v WHERE is_active;
 quantity:=coalesce((row_data->>'quantity')::numeric,1);
 IF row_data->>'recipe_id' IS NOT NULL THEN
  SELECT * INTO r FROM recipes WHERE id=(row_data->>'recipe_id')::uuid
  AND (visibility='public' OR created_by=auth.uid() OR is_admin());
  IF NOT FOUND THEN RAISE EXCEPTION 'Receptet kunde inte läsas'; END IF;
  personal:=recipe_points_for_user(r.id);
  IF personal->>'total_points' IS NULL OR personal->>'kcal_per_serving' IS NULL THEN RAISE EXCEPTION 'Ofullständigt recept'; END IF;
  result:=jsonb_build_object('points',(personal->>'total_points')::numeric/greatest(r.servings,1)*quantity,
   'kcal',(personal->>'kcal_per_serving')::numeric*quantity,
   'protein_g',coalesce((personal->>'protein_per_serving')::numeric,0)*quantity,
   'carbohydrate_g',coalesce((personal->>'carbs_per_serving')::numeric,0)*quantity,
   'fat_g',coalesce((personal->>'fat_per_serving')::numeric,0)*quantity,
   'fiber_g',coalesce((personal->>'fiber_per_serving')::numeric,0)*quantity,'nutrition_snapshot',personal);
 ELSIF row_data->>'food_id' IS NOT NULL THEN
  SELECT * INTO f FROM foods WHERE id=(row_data->>'food_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Varan kunde inte läsas'; END IF;
  SELECT * INTO n FROM food_nutrition WHERE food_id=f.id
   ORDER BY (per_amount=100 AND unit='g') DESC,created_at,id LIMIT 1;
  weight:=coalesce((row_data->>'weight_g')::numeric,
   CASE WHEN row_data->>'unit' IN ('g','ml') THEN quantity ELSE quantity*coalesce(f.serving_size_g,100) END);
  IF n.kcal IS NULL OR n.per_amount IS NULL OR n.per_amount<=0 THEN RAISE EXCEPTION 'Varans energivärde är okänt'; END IF;
  result:=jsonb_build_object('weight_g',weight,'points',round(food_score_v(f.id,version)*weight/100,1),
   -- Unknown nutrients other than energy are stored as 0, as the points formula treats them.
   'kcal',n.kcal*weight/n.per_amount,'protein_g',coalesce(n.protein_g,0)*weight/n.per_amount,
   'carbohydrate_g',coalesce(n.carbohydrate_g,0)*weight/n.per_amount,'fat_g',coalesce(n.fat_g,0)*weight/n.per_amount,
   'fiber_g',coalesce(n.fiber_g,0)*weight/n.per_amount,
   'nutrition_snapshot',to_jsonb(n)||jsonb_build_object('food_category',(SELECT slug FROM food_categories WHERE id=f.category_id),'food_name',f.name));
 ELSE
  -- A free-text meal has no source from which new points can honestly be derived.
  IF row_data->>'engine_version_id' IS DISTINCT FROM engine::text THEN
   RAISE EXCEPTION 'Måltiden behöver en vara eller ett recept för den nya poängmotorn';
  END IF;
  RETURN row_data;
 END IF;
 IF result->>'protein_g' IS NULL OR result->>'carbohydrate_g' IS NULL OR result->>'fat_g' IS NULL OR result->>'fiber_g' IS NULL THEN
  RAISE EXCEPTION 'Näringsunderlaget är ofullständigt';
 END IF;
 RETURN row_data || result || jsonb_build_object('engine_version_id',engine);
END $$;
REVOKE ALL ON FUNCTION current_diary_values(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION current_diary_values(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION calibrate_new_log() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('viktio.point-engine',16));
 IF (SELECT version FROM point_engine_versions WHERE is_active)<>'v2' THEN RETURN NEW; END IF;
 IF coalesce(current_setting('viktio.copy_history',true),'')='on' THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND points_paused) THEN RETURN NEW; END IF;
 NEW:=jsonb_populate_record(NEW,current_diary_values(to_jsonb(NEW)));
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS calibrated_new_log ON food_log;
CREATE TRIGGER calibrated_new_log BEFORE INSERT ON food_log FOR EACH ROW EXECUTE FUNCTION calibrate_new_log();

CREATE OR REPLACE FUNCTION calibrate_plan_snapshot() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE rows jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('viktio.point-engine',16));
 IF (SELECT version FROM point_engine_versions WHERE is_active)<>'v2' AND coalesce(current_setting('viktio.rebudget_templates',true),'')<>'on' THEN RETURN NEW; END IF;
 IF NEW.diary_rows IS NULL THEN
  IF NEW.recipe_id IS NOT NULL OR NEW.food_id IS NOT NULL THEN
   NEW.diary_rows:=jsonb_build_array(jsonb_build_object('recipe_id',NEW.recipe_id,'food_id',NEW.food_id,'name',NEW.name,'quantity',1,'unit','serving'));
  ELSIF NEW.saved_meal_id IS NOT NULL THEN
   SELECT jsonb_agg(to_jsonb(i) ORDER BY i.id) INTO NEW.diary_rows FROM saved_meal_items i JOIN saved_meals s ON s.id=i.saved_meal_id
   WHERE i.saved_meal_id=NEW.saved_meal_id AND s.user_id=auth.uid();
  END IF;
  IF NEW.diary_rows IS NULL THEN RAISE EXCEPTION 'Planraden % saknar beräkningsunderlag',NEW.id; END IF;
 END IF;
 SELECT jsonb_agg(current_diary_values(e.value) ORDER BY e.ordinality) INTO rows
 FROM jsonb_array_elements(NEW.diary_rows) WITH ORDINALITY e(value,ordinality);
 NEW.diary_rows:=coalesce(rows,'[]'::jsonb);
 SELECT coalesce(sum((value->>'points')::numeric),0) INTO NEW.points FROM jsonb_array_elements(NEW.diary_rows);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS calibrated_plan_snapshot ON meal_plan_items;
CREATE TRIGGER calibrated_plan_snapshot BEFORE INSERT OR UPDATE ON meal_plan_items FOR EACH ROW EXECUTE FUNCTION calibrate_plan_snapshot();

CREATE OR REPLACE FUNCTION activate_engine_version(p_version text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; original_uid text; previous_refresh text;
BEGIN
 original_uid:=current_setting('request.jwt.claim.sub',true);
 IF NOT is_admin() THEN RAISE EXCEPTION 'Endast administratörer får aktivera en motor'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('viktio.point-engine',16));
 LOCK TABLE point_engine_versions IN EXCLUSIVE MODE;
 IF p_version NOT IN ('v1','v2') OR NOT EXISTS(SELECT 1 FROM point_engine_versions WHERE version=p_version) THEN
 RAISE EXCEPTION 'Okänd motorversion'; END IF;
 UPDATE point_engine_versions SET is_active=false WHERE is_active;
 UPDATE point_engine_versions SET is_active=true WHERE version=p_version;
 -- Paused goals are updated too, but never unpaused or newly created by activation.
 UPDATE user_goals SET calorie_target=greatest(1500,calorie_target),
 daily_points_budget=daily_points_for_version(calorie_target,p_version),
 weekly_points_pool=round(daily_points_for_version(calorie_target,p_version)*.4),updated_at=now();
 FOR r IN SELECT id FROM recipes LOOP PERFORM recalculate_recipe(r.id); END LOOP;
 previous_refresh:=current_setting('viktio.rebudget_templates',true);
 PERFORM set_config('viktio.rebudget_templates','on',true);
  FOR r IN SELECT i.id,p.user_id FROM meal_plan_items i JOIN meal_plans p ON p.id=i.meal_plan_id LOOP
   PERFORM set_config('request.jwt.claim.sub',r.user_id::text,true);
   UPDATE meal_plan_items SET diary_rows=diary_rows WHERE id=r.id;
  END LOOP;
  FOR r IN SELECT s.id,s.user_id FROM saved_meals s LOOP
   PERFORM set_config('request.jwt.claim.sub',r.user_id::text,true);
   -- Unreconstructable templates abort activation instead of silently assigning new points.
   UPDATE saved_meal_items SET points=points WHERE saved_meal_id=r.id;
   UPDATE saved_meals SET total_points=total_points WHERE id=r.id;
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub',coalesce(original_uid,''),true);
  PERFORM set_config('viktio.rebudget_templates',coalesce(previous_refresh,''),true);
END $$;
REVOKE ALL ON FUNCTION activate_engine_version(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION activate_engine_version(text) TO authenticated;
-- New/updated goals always use the currently active version, even in an already open client.
CREATE OR REPLACE FUNCTION enforce_goal_budget() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('viktio.point-engine',16));
 IF (SELECT version FROM point_engine_versions WHERE is_active)<>'v2' THEN RETURN NEW; END IF;
 NEW.calorie_target:=greatest(1500,NEW.calorie_target);
 NEW.daily_points_budget:=daily_points_for_version(NEW.calorie_target,(SELECT version FROM point_engine_versions WHERE is_active));
 NEW.weekly_points_pool:=round(NEW.daily_points_budget*.4);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS calibrated_goal_budget ON user_goals;
CREATE TRIGGER calibrated_goal_budget BEFORE INSERT OR UPDATE ON user_goals FOR EACH ROW EXECUTE FUNCTION enforce_goal_budget();

-- Explicit history copying preserves the original version and values.
CREATE OR REPLACE FUNCTION copy_food_log(p_from date,p_to date,p_meal text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE copied integer; previous_copy text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inloggning krävs'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from=p_to THEN RAISE EXCEPTION 'Välj två olika datum'; END IF;
  IF p_meal IS NOT NULL AND p_meal NOT IN ('breakfast','lunch','dinner','snack') THEN RAISE EXCEPTION 'Ogiltig måltid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,11));
  previous_copy:=current_setting('viktio.copy_history',true);
  PERFORM set_config('viktio.copy_history','on',true);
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
  PERFORM set_config('viktio.copy_history',coalesce(previous_copy,''),true);
  RETURN copied;
END;
$$;

-- Saved meals are editable templates, not historical diary records.
CREATE OR REPLACE FUNCTION calibrate_saved_meal_item() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE values_now jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('viktio.point-engine',16));
 IF (SELECT version FROM point_engine_versions WHERE is_active)<>'v2' AND coalesce(current_setting('viktio.rebudget_templates',true),'')<>'on' THEN RETURN NEW; END IF;
 values_now:=current_diary_values(to_jsonb(NEW));
 NEW.points:=(values_now->>'points')::numeric;
 NEW.kcal:=(values_now->>'kcal')::numeric;
 NEW.protein_g:=(values_now->>'protein_g')::numeric;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS calibrated_saved_meal_item ON saved_meal_items;
CREATE TRIGGER calibrated_saved_meal_item BEFORE INSERT OR UPDATE ON saved_meal_items
 FOR EACH ROW EXECUTE FUNCTION calibrate_saved_meal_item();
CREATE OR REPLACE FUNCTION calibrate_saved_meal_total() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('viktio.point-engine',16));
 IF (SELECT version FROM point_engine_versions WHERE is_active)='v2' OR current_setting('viktio.rebudget_templates',true)='on' THEN
  NEW.total_points:=(SELECT coalesce(sum(points),0) FROM saved_meal_items WHERE saved_meal_id=NEW.id);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS calibrated_saved_meal_total ON saved_meals;
CREATE TRIGGER calibrated_saved_meal_total BEFORE UPDATE ON saved_meals
 FOR EACH ROW EXECUTE FUNCTION calibrate_saved_meal_total();

CREATE OR REPLACE FUNCTION refresh_meal_plan_item(p_item uuid) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$
 WITH updated AS(UPDATE meal_plan_items SET diary_rows=diary_rows WHERE id=p_item RETURNING *)
 SELECT to_jsonb(updated) FROM updated
$$;
REVOKE ALL ON FUNCTION refresh_meal_plan_item(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION refresh_meal_plan_item(uuid) TO authenticated;

-- Direct nutrition readers (scanner, quick-add and plan preview) need the same approved category
-- as search_foods. These are derived metadata, never a category inferred from an OFF name.
CREATE OR REPLACE FUNCTION nutrition_food_metadata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 SELECT f.name,c.slug INTO NEW.food_name,NEW.food_category FROM foods f
 LEFT JOIN food_categories c ON c.id=f.category_id WHERE f.id=NEW.food_id;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS nutrition_food_metadata ON food_nutrition;
CREATE TRIGGER nutrition_food_metadata BEFORE INSERT OR UPDATE ON food_nutrition
 FOR EACH ROW EXECUTE FUNCTION nutrition_food_metadata();
UPDATE food_nutrition SET food_name=food_name;
CREATE OR REPLACE FUNCTION sync_nutrition_food_metadata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE food_nutrition SET food_name=NEW.name WHERE food_id=NEW.id;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sync_nutrition_food_metadata ON foods;
CREATE TRIGGER sync_nutrition_food_metadata AFTER UPDATE OF name,category_id ON foods
 FOR EACH ROW EXECUTE FUNCTION sync_nutrition_food_metadata();
CREATE OR REPLACE FUNCTION sync_category_nutrition_metadata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE food_nutrition SET food_category=NEW.slug WHERE food_id IN(SELECT id FROM foods WHERE category_id=NEW.id);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sync_category_nutrition_metadata ON food_categories;
CREATE TRIGGER sync_category_nutrition_metadata AFTER UPDATE OF slug ON food_categories
 FOR EACH ROW EXECUTE FUNCTION sync_category_nutrition_metadata();
