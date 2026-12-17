-- An outdoor session and its ordinary activity entry share an ID and owner.
CREATE UNIQUE INDEX IF NOT EXISTS idx_activity_log_id_owner ON public.activity_log (id, user_id);

CREATE TABLE IF NOT EXISTS public.outdoor_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('walk', 'run', 'bike')),
  started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL CHECK (finished_at >= started_at),
  moving_seconds integer NOT NULL CHECK (moving_seconds > 0),
  distance_m numeric NOT NULL CHECK (distance_m > 0 AND distance_m < 'Infinity'::numeric),
  elevation_gain_m integer CHECK (elevation_gain_m >= 0),
  estimated_kcal integer NOT NULL CHECK (estimated_kcal >= 0),
  splits jsonb NOT NULL CHECK (jsonb_typeof(splits) = 'array'),
  route jsonb NOT NULL CHECK (jsonb_typeof(route) = 'array'),
  CHECK (moving_seconds <= ceil(extract(epoch FROM finished_at - started_at))),
  FOREIGN KEY (id, user_id) REFERENCES public.activity_log(id, user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_outdoor_sessions_user_started ON public.outdoor_sessions (user_id, started_at DESC, id DESC);
ALTER TABLE public.outdoor_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS select_own_outdoor_sessions ON public.outdoor_sessions;
CREATE POLICY select_own_outdoor_sessions ON public.outdoor_sessions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.outdoor_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.outdoor_sessions TO authenticated;

-- One transaction ensures a failed save never produces a partial entry. An identical
-- request after a lost response returns the existing ID without counting it twice.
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
      distance_m, elevation_gain_m, estimated_kcal, splits, route)
    VALUES (session_row.id, owner_id, session_row.activity_type, session_row.started_at, session_row.finished_at,
      session_row.moving_seconds, session_row.distance_m, session_row.elevation_gain_m, session_row.estimated_kcal,
      session_row.splits, session_row.route);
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
