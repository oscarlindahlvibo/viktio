ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS points_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pause_reason text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_points_pause_reason_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_points_pause_reason_check
  CHECK ((NOT points_paused AND pause_reason IS NULL)
    OR (points_paused AND pause_reason IS NOT NULL AND pause_reason IN ('user', 'age')));

CREATE OR REPLACE FUNCTION public.enforce_profile_age_pause()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.date_of_birth IS NULL OR NOT isfinite(NEW.date_of_birth)
    OR EXTRACT(YEAR FROM age((statement_timestamp() AT TIME ZONE 'Europe/Stockholm')::date, NEW.date_of_birth)) < 18
  THEN
    NEW.points_paused := true;
    NEW.pause_reason := 'age';
  ELSIF NEW.pause_reason = 'age' THEN
    NEW.points_paused := false;
    NEW.pause_reason := NULL;
  ELSIF NEW.points_paused THEN
    NEW.pause_reason := 'user';
  ELSE
    NEW.pause_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_profile_age_pause ON public.profiles;
CREATE TRIGGER enforce_profile_age_pause BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_age_pause();

-- Re-evaluate existing profiles with the same rule as future writes.
UPDATE public.profiles SET date_of_birth = date_of_birth;

-- Bring existing automatic budgets up to the same floor as new budgets.
UPDATE public.user_goals
SET calorie_target = 1500, daily_points_budget = 34, weekly_points_pool = 14, updated_at = now()
WHERE calorie_target < 1500;

ALTER TABLE public.training_sessions
  ADD COLUMN IF NOT EXISTS active_seconds integer CHECK (active_seconds >= 0),
  ADD COLUMN IF NOT EXISTS paused_seconds integer CHECK (paused_seconds >= 0),
  ADD COLUMN IF NOT EXISTS completed_as_planned boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.save_training_session(p_session jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_id uuid := (p_session->>'id')::uuid;
  v_session public.training_sessions%ROWTYPE;
  v_activity_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Session ID required' USING ERRCODE = '22023';
  END IF;

  -- Serialize retries before evaluating the rest of the payload.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_id::text, 0));
  SELECT * INTO v_session FROM public.training_sessions WHERE id = v_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    IF jsonb_typeof(p_session->'sets') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Sets must be an array' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_session->'sets') = 0 THEN
      RAISE EXCEPTION 'At least one set is required' USING ERRCODE = '22023';
    END IF;
    IF p_session->>'active_seconds' IS NULL OR p_session->>'paused_seconds' IS NULL
      OR p_session->>'finished_at' IS NULL
      OR (p_session->>'finished_at')::timestamptz < (p_session->>'started_at')::timestamptz
    THEN
      RAISE EXCEPTION 'Invalid session time' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.training_sessions (
      id, user_id, name, program_key, program_day, started_at, finished_at, duration_min,
      active_seconds, paused_seconds, completed_as_planned
    )
    VALUES (
      v_id, v_user_id, p_session->>'name', p_session->>'program_key', (p_session->>'program_day')::int,
      (p_session->>'started_at')::timestamptz, (p_session->>'finished_at')::timestamptz,
      greatest(1, round((p_session->>'active_seconds')::numeric / 60)::int),
      (p_session->>'active_seconds')::int, (p_session->>'paused_seconds')::int,
      coalesce((p_session->>'completed_as_planned')::boolean, false)
    )
    RETURNING * INTO v_session;

    INSERT INTO public.activity_log (
      user_id, activity, duration_min, intensity, estimated_kcal, bonus_points, source, logged_at
    )
    VALUES (
      v_user_id, v_session.name, v_session.duration_min, 'moderate', (p_session->>'estimated_kcal')::numeric,
      (p_session->>'bonus_points')::numeric, 'training', (p_session->>'logged_at')::date
    )
    RETURNING id INTO v_activity_id;

    UPDATE public.training_sessions SET activity_log_id = v_activity_id WHERE id = v_id AND user_id = v_user_id;

    INSERT INTO public.training_sets (
      session_id, user_id, exercise_slug, exercise_name, set_number, reps, weight_kg, duration_sec
    )
    SELECT v_id, v_user_id, s.exercise_slug, s.exercise_name, s.set_number, s.reps, s.weight_kg, s.duration_sec
    FROM jsonb_to_recordset(p_session->'sets') AS s(
      exercise_slug text, exercise_name text, set_number int, reps int, weight_kg numeric, duration_sec int
    );

    IF EXISTS (
      SELECT 1 FROM public.training_sets
      WHERE session_id = v_id AND user_id = v_user_id
        AND (set_number <= 0 OR weight_kg < 0 OR reps <= 0 OR duration_sec <= 0
          OR ((reps IS NULL) = (duration_sec IS NULL)))
    ) THEN
      RAISE EXCEPTION 'Invalid training set' USING ERRCODE = '22023';
    END IF;

    UPDATE public.training_programs
    SET next_day = (p_session->>'next_program_day')::int
    WHERE user_id = v_user_id AND program_key = v_session.program_key
      AND next_day = v_session.program_day AND started_at <= v_session.started_at;
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', saved.id, 'minutes', saved.duration_min,
      'kcal', activity.estimated_kcal, 'points', activity.bonus_points,
      'records', coalesce((
        SELECT jsonb_agg(DISTINCT current_set.exercise_name)
        FROM public.training_sets current_set
        WHERE current_set.session_id = saved.id AND current_set.user_id = v_user_id
          AND current_set.completed AND current_set.weight_kg > 0 AND current_set.reps > 0
          AND round(current_set.weight_kg * (1 + current_set.reps / 30.0), 1) > (
            SELECT max(round(previous_set.weight_kg * (1 + previous_set.reps / 30.0), 1))
            FROM public.training_sets previous_set
            JOIN public.training_sessions previous_session ON previous_session.id = previous_set.session_id
            WHERE previous_set.user_id = v_user_id AND previous_set.exercise_slug = current_set.exercise_slug
              AND previous_set.completed AND previous_set.weight_kg > 0 AND previous_set.reps > 0
              AND (previous_session.created_at, previous_session.id) < (saved.created_at, saved.id)
          )
      ), '[]'::jsonb)
    )
    FROM public.training_sessions saved
    LEFT JOIN public.activity_log activity ON activity.id = saved.activity_log_id
    WHERE saved.id = v_id AND saved.user_id = v_user_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_training_session(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_training_session(jsonb) TO authenticated;
