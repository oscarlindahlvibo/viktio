-- Independent display preferences. Existing nutrition snapshots and point budgets are untouched.
ALTER TABLE public.user_goals
  ADD COLUMN IF NOT EXISTS tracking_mode text NOT NULL DEFAULT 'points',
  ADD COLUMN IF NOT EXISTS carb_level text NOT NULL DEFAULT 'moderate',
  ADD COLUMN IF NOT EXISTS macro_profile text NOT NULL DEFAULT 'balanced',
  ADD COLUMN IF NOT EXISTS fasting_mode text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS fasting_window_start time NOT NULL DEFAULT '10:00',
  ADD COLUMN IF NOT EXISTS fasting_days integer[] NOT NULL DEFAULT ARRAY[1,4];
-- No clinical flags existed in profiles. NULL means not yet reviewed, not absence of risk.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nutrition_safety jsonb,
  ADD COLUMN IF NOT EXISTS points_paused boolean NOT NULL DEFAULT true;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS nutrition_safety_valid;
ALTER TABLE public.profiles ADD CONSTRAINT nutrition_safety_valid CHECK (
  nutrition_safety IS NULL OR (
    jsonb_typeof(nutrition_safety) = 'object'
    AND nutrition_safety ?& ARRAY['pregnant','breastfeeding','type1_diabetes','eating_disorder']
    AND jsonb_typeof(nutrition_safety->'pregnant') = 'boolean'
    AND jsonb_typeof(nutrition_safety->'breastfeeding') = 'boolean'
    AND jsonb_typeof(nutrition_safety->'type1_diabetes') = 'boolean'
    AND jsonb_typeof(nutrition_safety->'eating_disorder') = 'boolean'
  )
);
ALTER TABLE public.user_goals DROP CONSTRAINT IF EXISTS diet_preferences_valid;
ALTER TABLE public.user_goals ADD CONSTRAINT diet_preferences_valid CHECK (
  tracking_mode IN ('points','carbs','calories')
  AND carb_level IN ('strict','moderate','light')
  AND macro_profile IN ('balanced','high_protein')
  AND fasting_mode IN ('none','16:8','14:10','5:2')
  AND EXTRACT(hour FROM fasting_window_start) < 24
  AND EXTRACT(second FROM fasting_window_start) = 0
  AND (fasting_mode <> '5:2' OR (
    cardinality(fasting_days) = 2 AND array_ndims(fasting_days) = 1
    AND array_lower(fasting_days,1) = 1 AND array_position(fasting_days,NULL) IS NULL
    AND fasting_days[1] BETWEEN 0 AND 6 AND fasting_days[2] BETWEEN 0 AND 6
    AND abs(fasting_days[1]-fasting_days[2]) NOT IN (0,1,6)
  ))
);
CREATE OR REPLACE FUNCTION public.enforce_diet_safety() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE eligible boolean;
BEGIN
  SELECT coalesce(
    isfinite(date_of_birth) AND date_of_birth <= ((statement_timestamp() AT TIME ZONE 'Europe/Stockholm')::date - interval '18 years')::date
    AND points_paused = false
    AND nutrition_safety @> '{"pregnant":false,"breastfeeding":false,"type1_diabetes":false,"eating_disorder":false}'::jsonb,
    false) INTO eligible FROM public.profiles WHERE id=NEW.user_id;
  IF NOT coalesce(eligible,false) AND (NEW.fasting_mode <> 'none' OR (NEW.tracking_mode='carbs' AND NEW.carb_level='strict')) THEN
    RAISE EXCEPTION 'Fasta och strikt lågkolhydratkost är spärrade av säkerhetsskäl.' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS diet_safety ON public.user_goals;
CREATE TRIGGER diet_safety BEFORE INSERT OR UPDATE ON public.user_goals
FOR EACH ROW EXECUTE FUNCTION public.enforce_diet_safety();
CREATE OR REPLACE FUNCTION public.reset_unsafe_diet() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(
    isfinite(NEW.date_of_birth) AND NEW.date_of_birth <= ((statement_timestamp() AT TIME ZONE 'Europe/Stockholm')::date - interval '18 years')::date
    AND NEW.points_paused = false
    AND NEW.nutrition_safety @> '{"pregnant":false,"breastfeeding":false,"type1_diabetes":false,"eating_disorder":false}'::jsonb,
    false) THEN
    UPDATE public.user_goals SET fasting_mode='none', carb_level=CASE WHEN carb_level='strict' THEN 'moderate' ELSE carb_level END
    WHERE user_id=NEW.id AND (fasting_mode <> 'none' OR carb_level='strict');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS reset_unsafe_diet ON public.profiles;
CREATE TRIGGER reset_unsafe_diet AFTER UPDATE OF nutrition_safety,date_of_birth,points_paused ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.reset_unsafe_diet();
-- Existing owner RLS policies are retained; neither function bypasses them.
