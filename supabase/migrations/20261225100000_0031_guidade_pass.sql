-- Guided outdoor sessions remember which workout and plan session they followed.
ALTER TABLE public.outdoor_sessions ADD COLUMN IF NOT EXISTS guided jsonb
  CHECK (guided IS NULL OR (
    jsonb_typeof(guided) = 'object'
    AND jsonb_typeof(guided->'workout_id') = 'string' AND length(guided->>'workout_id') <= 80
    AND jsonb_typeof(guided->'title') = 'string' AND length(guided->>'title') <= 80
    AND jsonb_typeof(guided->'completed') = 'boolean'
    AND (guided->'plan_id' IS NULL OR jsonb_typeof(guided->'plan_id') IN ('string', 'null'))
    AND (guided->'week' IS NULL OR jsonb_typeof(guided->'week') IN ('number', 'null'))
    AND (guided->'session' IS NULL OR jsonb_typeof(guided->'session') IN ('number', 'null'))
  ));

CREATE INDEX IF NOT EXISTS idx_outdoor_sessions_plan ON public.outdoor_sessions (user_id, (guided->>'plan_id'))
  WHERE guided IS NOT NULL;

CREATE OR REPLACE FUNCTION public.save_outdoor_session(p_session jsonb, p_logged_at date)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  session_row public.outdoor_sessions;
  owner_id uuid := auth.uid();
  activity_name text;
BEGIN
  IF owner_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  session_row := jsonb_populate_record(NULL::public.outdoor_sessions, p_session);
  activity_name := CASE session_row.activity_type
    WHEN 'walk' THEN 'Promenad'
    WHEN 'run' THEN 'Löpning'
    WHEN 'bike' THEN 'Cykling'
  END;

  IF EXISTS (
    SELECT 1 FROM public.outdoor_sessions
    WHERE id = session_row.id AND user_id = owner_id
  ) THEN
    RETURN session_row.id;
  END IF;

  IF (SELECT count(*) FROM jsonb_array_elements(session_row.route) segment,
       LATERAL jsonb_array_elements(segment) point) > 1000 THEN
    RAISE EXCEPTION 'Route exceeds 1000 points' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.activity_log (id, user_id, activity, duration_min, distance_km, estimated_kcal, bonus_points, source, logged_at)
  VALUES (session_row.id, owner_id, activity_name, greatest(1, round(session_row.moving_seconds / 60.0)::integer),
    round(session_row.distance_m / 1000, 3), session_row.estimated_kcal, 0, 'outdoor', p_logged_at)
  ON CONFLICT (id) DO NOTHING;

  IF FOUND THEN
    INSERT INTO public.outdoor_sessions (id, user_id, activity_type, started_at, finished_at, moving_seconds,
      distance_m, elevation_gain_m, estimated_kcal, splits, route, guided)
    VALUES (session_row.id, owner_id, session_row.activity_type, session_row.started_at, session_row.finished_at,
      session_row.moving_seconds, session_row.distance_m, session_row.elevation_gain_m, session_row.estimated_kcal,
      session_row.splits, session_row.route, session_row.guided);
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.outdoor_sessions
    WHERE id = session_row.id AND user_id = owner_id
  ) THEN
    RAISE EXCEPTION 'Unavailable session ID' USING ERRCODE = '23505';
  END IF;

  RETURN session_row.id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_outdoor_session(jsonb, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_outdoor_session(jsonb, date) TO authenticated;
