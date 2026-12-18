-- No raw audio or raw movement samples. Times in JSON are Unix milliseconds.
CREATE TABLE IF NOT EXISTS public.sleep_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  wake_date date NOT NULL,
  time_in_bed_min double precision NOT NULL CHECK (time_in_bed_min >= 0),
  sleep_min double precision NOT NULL CHECK (sleep_min >= 0 AND sleep_min <= time_in_bed_min),
  quality integer CHECK (quality BETWEEN 0 AND 100),
  morning_feeling text CHECK (morning_feeling IN ('tired','okay','rested')),
  tags text[] NOT NULL DEFAULT '{}',
  stages jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(stages) = 'array'),
  sound_events jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(sound_events) = 'array'),
  source text NOT NULL DEFAULT 'night_mode' CHECK (source IN ('night_mode','manual')),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ended_at >= started_at),
  CHECK (tags <@ ARRAY['Koffein','Alkohol','Träning','Sen måltid','Stress']::text[])
);
CREATE INDEX IF NOT EXISTS sleep_sessions_owner_end ON public.sleep_sessions(user_id, ended_at DESC);
ALTER TABLE public.sleep_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sleep_sessions_own ON public.sleep_sessions;
CREATE POLICY sleep_sessions_own ON public.sleep_sessions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sleep_sessions TO authenticated;
REVOKE ALL ON public.sleep_sessions FROM anon;
-- Execute with the caller's RLS. Only a completed night with measured data fills an empty field.
-- An existing value (including zero or an earlier automatic value) is never overwritten.
CREATE OR REPLACE FUNCTION public.sleep_session_checkin() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NEW.completed AND NEW.time_in_bed_min > 0
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.stages) s WHERE s->>'phase' IN ('awake','light','deep')) THEN
    INSERT INTO public.daily_checkins(user_id, date, sleep_hours)
    VALUES (NEW.user_id, NEW.wake_date, LEAST(24, round((NEW.sleep_min / 60)::numeric, 2)))
    ON CONFLICT (user_id,date) DO UPDATE SET sleep_hours = EXCLUDED.sleep_hours
      WHERE daily_checkins.sleep_hours IS NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sleep_session_checkin ON public.sleep_sessions;
CREATE TRIGGER sleep_session_checkin AFTER INSERT OR UPDATE OF completed, sleep_min ON public.sleep_sessions
  FOR EACH ROW EXECUTE FUNCTION public.sleep_session_checkin();
