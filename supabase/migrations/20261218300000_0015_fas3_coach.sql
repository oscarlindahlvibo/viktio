CREATE TABLE IF NOT EXISTS public.coach_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  situation text NOT NULL CHECK (char_length(btrim(situation)) BETWEEN 1 AND 160),
  action text NOT NULL CHECK (char_length(btrim(action)) BETWEEN 1 AND 160),
  active boolean NOT NULL DEFAULT true,
  reminder_selected boolean NOT NULL DEFAULT false CHECK (active OR NOT reminder_selected),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL CHECK (extract(isodow FROM week_start) = 1),
  went_well text NOT NULL CHECK (char_length(btrim(went_well)) BETWEEN 1 AND 500),
  hard text NOT NULL CHECK (char_length(btrim(hard)) BETWEEN 1 AND 500),
  next_try text NOT NULL CHECK (char_length(btrim(next_try)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS public.coach_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id text NOT NULL CHECK (char_length(message_id) BETWEEN 1 AND 40),
  helped text NOT NULL CHECK (helped IN ('ja', 'lite', 'nej')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coach_impressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_day date NOT NULL,
  event_kind text NOT NULL CHECK (event_kind IN ('start', 'return', 'logged', 'training', 'help')),
  message_id text NOT NULL CHECK (char_length(message_id) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, local_day, message_id)
);

CREATE INDEX IF NOT EXISTS coach_plans_owner_idx ON public.coach_plans (user_id);
CREATE INDEX IF NOT EXISTS coach_feedback_owner_idx ON public.coach_feedback (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS coach_impressions_proactive_idx
  ON public.coach_impressions (user_id, local_day, event_kind) WHERE event_kind <> 'help';

ALTER TABLE public.coach_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_reflections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_impressions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.coach_plans, public.coach_reflections, public.coach_feedback, public.coach_impressions
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.coach_reflections TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.coach_feedback TO authenticated;
GRANT SELECT ON public.coach_impressions TO authenticated;

DROP POLICY IF EXISTS coach_plans_owner ON public.coach_plans;
CREATE POLICY coach_plans_owner ON public.coach_plans FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS coach_reflections_owner ON public.coach_reflections;
CREATE POLICY coach_reflections_owner ON public.coach_reflections FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS coach_feedback_owner ON public.coach_feedback;
CREATE POLICY coach_feedback_owner ON public.coach_feedback FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS coach_impressions_owner ON public.coach_impressions;
CREATE POLICY coach_impressions_owner ON public.coach_impressions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.enforce_coach_plan_limit()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.user_id::text, 151));
  IF (SELECT count(*) FROM public.coach_plans WHERE user_id = NEW.user_id AND id <> NEW.id) >= 5 THEN
    RAISE EXCEPTION 'At most five coach plans per user' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS coach_plan_limit ON public.coach_plans;
CREATE TRIGGER coach_plan_limit BEFORE INSERT ON public.coach_plans
  FOR EACH ROW EXECUTE FUNCTION public.enforce_coach_plan_limit();

CREATE OR REPLACE FUNCTION public.reserve_coach_impression(p_day date, p_event text, p_message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  owner_id uuid := auth.uid();
BEGIN
  IF owner_id IS NULL OR p_day IS NULL OR p_day NOT BETWEEN current_date - 1 AND current_date + 1
     OR p_event IS NULL OR p_event NOT IN ('start', 'return', 'logged', 'training', 'help')
     OR p_message IS NULL OR char_length(p_message) NOT BETWEEN 1 AND 40 OR p_message = 'C01' THEN
    RETURN false;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 152));
  IF (SELECT count(*) FROM public.coach_impressions WHERE user_id = owner_id AND local_day = p_day) >= 3
     OR EXISTS (
       SELECT 1 FROM public.coach_impressions
       WHERE user_id = owner_id AND message_id = p_message AND local_day BETWEEN p_day - 13 AND p_day + 13
     )
     OR (p_event <> 'help' AND EXISTS (
       SELECT 1 FROM public.coach_impressions WHERE user_id = owner_id AND local_day = p_day AND event_kind = p_event
     )) THEN
    RETURN false;
  END IF;

  INSERT INTO public.coach_impressions (user_id, local_day, event_kind, message_id)
    VALUES (owner_id, p_day, p_event, p_message);
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_coach_plan_limit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reserve_coach_impression(date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_coach_impression(date, text, text) TO authenticated;
