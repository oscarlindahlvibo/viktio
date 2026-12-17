ALTER TABLE public.activity_log
  ADD COLUMN IF NOT EXISTS health_window_start timestamptz,
  ADD COLUMN IF NOT EXISTS health_window_end timestamptz;

CREATE OR REPLACE FUNCTION public.health_session_windows(p_user uuid, p_start timestamptz, p_end timestamptz)
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  training jsonb;
  outdoors jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR p_user IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Health data belongs to another account' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object('start', started_at, 'end', finished_at)
                            ORDER BY started_at, finished_at), '[]'::jsonb)
  INTO training
  FROM public.training_sessions
  WHERE user_id = p_user AND started_at < p_end AND finished_at > p_start;

  -- Outdoor sessions first appear in migration 0023.
  IF to_regclass('public.outdoor_sessions') IS NOT NULL THEN
    EXECUTE 'SELECT coalesce(jsonb_agg(jsonb_build_object(''start'', started_at, ''end'', finished_at)
                                      ORDER BY started_at, finished_at), ''[]''::jsonb)
             FROM public.outdoor_sessions
             WHERE user_id = $1 AND started_at < $3 AND finished_at > $2'
      INTO outdoors USING p_user, p_start, p_end;
  END IF;

  RETURN training || outdoors;
END;
$$;

REVOKE ALL ON FUNCTION public.health_session_windows(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.health_session_windows(uuid, timestamptz, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_health_import(
  p_user uuid, p_start timestamptz, p_end timestamptz, p_sessions jsonb, p_days jsonb, p_weights jsonb
)
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  day_row record;
  weights_inserted integer;
BEGIN
  IF auth.uid() IS NULL OR p_user IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Health data belongs to another account' USING ERRCODE = '42501';
  END IF;

  -- Coordinate with pass saves, including requests from a different device.
  IF jsonb_array_length(p_days) > 0 THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('health activity:' || p_user::text, 0));
    IF public.health_session_windows(p_user, p_start, p_end) IS DISTINCT FROM p_sessions THEN
      RAISE EXCEPTION 'Sessions changed during health import' USING ERRCODE = '40001';
    END IF;
  END IF;

  FOR day_row IN
    SELECT * FROM jsonb_to_recordset(p_days) AS d(
      date date, start timestamptz, "end" timestamptz, steps integer,
      "stepKcal" integer, "energyKcal" integer
    ) ORDER BY date
  LOOP
    IF day_row.steps IS NOT NULL THEN
      INSERT INTO public.daily_checkins (user_id, date, steps)
      VALUES (p_user, day_row.date, day_row.steps)
      ON CONFLICT (user_id, date) DO UPDATE SET steps = excluded.steps, updated_at = now();
    END IF;

    -- If only one source was fetched, preserve previously imported energy and suppress
    -- a step estimate for that day unless both streams could be reconciled by interval.
    IF day_row."energyKcal" IS NOT NULL THEN
      DELETE FROM public.activity_log
      WHERE user_id = p_user AND logged_at = day_row.date AND source = 'health_energy';
      IF day_row."energyKcal" > 0 THEN
        INSERT INTO public.activity_log (
          user_id, logged_at, activity, duration_min, estimated_kcal, source, health_window_start, health_window_end
        ) VALUES (p_user, day_row.date, 'Importerad aktiv energi', 0, day_row."energyKcal", 'health_energy', day_row.start, day_row."end");
      END IF;
    END IF;

    IF day_row.steps IS NOT NULL OR day_row."energyKcal" > 0 THEN
      DELETE FROM public.activity_log
      WHERE user_id = p_user AND logged_at = day_row.date AND source = 'health_steps';

      IF day_row."stepKcal" > 0 AND (
        day_row."energyKcal" IS NOT NULL OR NOT EXISTS (
          SELECT 1 FROM public.activity_log
          WHERE user_id = p_user AND logged_at = day_row.date AND source = 'health_energy'
        )
      ) THEN
        INSERT INTO public.activity_log (
          user_id, logged_at, activity, duration_min, estimated_kcal, source, health_window_start, health_window_end
        ) VALUES (
          p_user, day_row.date, day_row.steps || ' steg', 0, day_row."stepKcal", 'health_steps', day_row.start, day_row."end"
        );
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.weight_entries (user_id, logged_at, weight_kg, source)
  SELECT p_user, w.logged_at, w.weight_kg, 'health'
  FROM jsonb_to_recordset(p_weights) AS w(logged_at timestamptz, weight_kg numeric)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.weight_entries AS e WHERE e.user_id = p_user AND e.logged_at = w.logged_at
  )
  ON CONFLICT (user_id, logged_at) WHERE source = 'health' DO NOTHING;
  GET DIAGNOSTICS weights_inserted = ROW_COUNT;
  RETURN weights_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.save_health_import(uuid, timestamptz, timestamptz, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_health_import(uuid, timestamptz, timestamptz, jsonb, jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.invalidate_health_activity_for_session()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NEW.finished_at IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.started_at = OLD.started_at AND NEW.finished_at IS NOT DISTINCT FROM OLD.finished_at THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('health activity:' || NEW.user_id::text, 0));
  -- Until the next import can use the native samples, discard estimates for affected days.
  DELETE FROM public.activity_log
  WHERE user_id = NEW.user_id AND source IN ('health_steps', 'health_energy')
    AND coalesce(health_window_start, logged_at::timestamp AT TIME ZONE 'Europe/Stockholm') < NEW.finished_at
    AND coalesce(health_window_end, (logged_at + 1)::timestamp AT TIME ZONE 'Europe/Stockholm') > NEW.started_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS invalidate_health_activity ON public.training_sessions;
CREATE TRIGGER invalidate_health_activity
AFTER INSERT OR UPDATE OF started_at, finished_at ON public.training_sessions
FOR EACH ROW EXECUTE FUNCTION public.invalidate_health_activity_for_session();

DO $$
BEGIN
  IF to_regclass('public.outdoor_sessions') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS invalidate_health_activity ON public.outdoor_sessions;
    CREATE TRIGGER invalidate_health_activity
    AFTER INSERT OR UPDATE OF started_at, finished_at ON public.outdoor_sessions
    FOR EACH ROW EXECUTE FUNCTION public.invalidate_health_activity_for_session();
  END IF;
END;
$$;
