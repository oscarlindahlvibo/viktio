ALTER TABLE public.foods
  ADD COLUMN IF NOT EXISTS license text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS nutrient_basis text CHECK (nutrient_basis IN ('100g','100ml')),
  ADD COLUMN IF NOT EXISTS quality text CHECK (quality IN ('approved','rejected')),
  ADD COLUMN IF NOT EXISTS field_sources jsonb,
  ADD COLUMN IF NOT EXISTS ingredients_sv text,
  ADD COLUMN IF NOT EXISTS category_hint text,
  ADD COLUMN IF NOT EXISTS net_amount numeric,
  ADD COLUMN IF NOT EXISTS net_unit text CHECK (net_unit IN ('g','ml')),
  ADD COLUMN IF NOT EXISTS source_fetched_at timestamptz,
  ADD COLUMN IF NOT EXISTS source_version text;

-- Fail safely if historical duplicates require manual reconciliation.
CREATE UNIQUE INDEX IF NOT EXISTS foods_barcode_unique ON public.foods(barcode)
  WHERE barcode IS NOT NULL;

INSERT INTO public.food_sources(name,slug) VALUES
  ('Open Food Facts','open_food_facts'), ('Dabas','dabas'),
  ('GS1 Validoo','validoo'), ('Livsmedelsverket','livsmedelsverket')
ON CONFLICT (slug) DO NOTHING;

-- 0029 lets users create imported products too. Only privileged imports can
-- attach reviewed register metadata to a product.
CREATE OR REPLACE FUNCTION public.guard_register_metadata() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_admin() THEN
    NEW.quality := NULL;
    NEW.field_sources := NULL;
    NEW.license := NULL;
    NEW.source_url := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_register_metadata ON public.foods;
CREATE TRIGGER guard_register_metadata BEFORE INSERT OR UPDATE ON public.foods
  FOR EACH ROW EXECUTE FUNCTION public.guard_register_metadata();
NOTIFY pgrst, 'reload schema';
CREATE INDEX IF NOT EXISTS food_nutrition_register_food_idx ON public.food_nutrition(food_id);
