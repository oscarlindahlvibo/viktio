CREATE TABLE IF NOT EXISTS public.body_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('waist', 'hip', 'chest', 'upper_arm', 'thigh')),
  value_cm numeric NOT NULL CHECK (value_cm > 0 AND value_cm <= 500),
  logged_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_body_measurements_owner_date
  ON public.body_measurements (user_id, logged_at, id);

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.body_measurements FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.body_measurements TO authenticated;

DROP POLICY IF EXISTS own_body_measurements ON public.body_measurements;
CREATE POLICY own_body_measurements ON public.body_measurements
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
