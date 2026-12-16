ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS routine_keys text[] NOT NULL DEFAULT '{}' CHECK (cardinality(routine_keys) <= 5),
  ADD COLUMN IF NOT EXISTS routine_water_glasses integer NOT NULL DEFAULT 6 CHECK (routine_water_glasses BETWEEN 1 AND 14),
  ADD COLUMN IF NOT EXISTS routine_sleep_start time NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS routine_sleep_end time NOT NULL DEFAULT '23:00',
  ADD COLUMN IF NOT EXISTS weekly_movement_minutes integer CHECK (weekly_movement_minutes BETWEEN 1 AND 10080);

ALTER TABLE public.daily_checkins
  ADD COLUMN IF NOT EXISTS routine_vegetables_done boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS routine_walk_done boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS routine_sleep_done boolean NOT NULL DEFAULT false;

ALTER TABLE public.training_programs
  ADD COLUMN IF NOT EXISTS starter_deferred_until date,
  ADD COLUMN IF NOT EXISTS starter_deferred_day integer;
