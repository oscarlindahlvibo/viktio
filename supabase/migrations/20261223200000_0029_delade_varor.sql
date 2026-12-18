-- Shared products added by users: name, brand, barcode, photo and nutrition per 100 g.
-- Every user can read them; only the creator (or an admin) can change them.
-- They carry status 'user_created' until an admin verifies them.
-- Guards keep user rows honest: no zero-point or manual points, no verified status,
-- plausible nutrition, one shared product per barcode, photos only from the user's own folder.

CREATE OR REPLACE FUNCTION public.guard_user_food() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  own_images text;
BEGIN
  -- Service role, migrations and admins are not limited.
  IF uid IS NULL OR is_admin() THEN RETURN NEW; END IF;

  own_images := '%/storage/v1/object/public/food-images/' || uid::text || '/%';

  IF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
    NEW.status := OLD.status;
    NEW.zero_point := OLD.zero_point;
    NEW.manual_points := OLD.manual_points;
    NEW.canonical_food_id := OLD.canonical_food_id;
    NEW.category_id := OLD.category_id;
    NEW.source_id := OLD.source_id;
    IF NEW.image_url IS DISTINCT FROM OLD.image_url AND NEW.image_url IS NOT NULL AND NEW.image_url NOT LIKE own_images THEN
      RAISE EXCEPTION 'Bilden måste laddas upp via appen' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    NEW.created_by := uid;
    IF NEW.status NOT IN ('imported', 'user_created') THEN NEW.status := 'user_created'; END IF;
    NEW.zero_point := false;
    NEW.manual_points := NULL;
    NEW.canonical_food_id := NULL;
    NEW.category_id := NULL;
    IF (SELECT count(*) FROM foods WHERE created_by = uid AND created_at > now() - interval '1 day') >= 50 THEN
      RAISE EXCEPTION 'Du har lagt till många varor i dag. Försök igen i morgon.' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.image_url IS NOT NULL AND NEW.image_url NOT LIKE own_images
       AND NOT (NEW.status = 'imported' AND NEW.image_url LIKE 'https://%.openfoodfacts.org/%') THEN
      RAISE EXCEPTION 'Bilden måste laddas upp via appen' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.status = 'user_created' THEN
      NEW.source_id := NULL;
      IF NEW.barcode IS NOT NULL AND EXISTS (SELECT 1 FROM foods WHERE barcode = NEW.barcode) THEN
        RAISE EXCEPTION 'Det finns redan en vara med den streckkoden' USING ERRCODE = 'unique_violation';
      END IF;
    END IF;
  END IF;

  NEW.name := btrim(NEW.name);
  NEW.brand := nullif(btrim(NEW.brand), '');
  NEW.barcode := nullif(btrim(NEW.barcode), '');
  IF length(NEW.name) NOT BETWEEN 2 AND 120 OR length(coalesce(NEW.brand, '')) > 80
     OR length(coalesce(NEW.package_size, '')) > 40 OR length(coalesce(NEW.serving_description, '')) > 60 THEN
    RAISE EXCEPTION 'Namn, märke eller förpackning är för långt' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.barcode IS NOT NULL AND NEW.barcode !~ '^[0-9]{8,14}$' THEN
    RAISE EXCEPTION 'Streckkoden ska vara 8–14 siffror' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.serving_size_g IS NOT NULL AND (NEW.serving_size_g <= 0 OR NEW.serving_size_g > 2000) THEN
    RAISE EXCEPTION 'Portionen ska vara mellan 0 och 2000 g' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_user_food ON public.foods;
CREATE TRIGGER guard_user_food BEFORE INSERT OR UPDATE ON public.foods
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_food();

CREATE OR REPLACE FUNCTION public.guard_user_nutrition() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR is_admin() THEN RETURN NEW; END IF;
  -- Open Food Facts imports keep their source values; only hand-entered products are checked.
  IF NOT EXISTS (SELECT 1 FROM foods WHERE id = NEW.food_id AND status = 'user_created') THEN RETURN NEW; END IF;
  IF NEW.per_amount <> 100 OR NEW.unit NOT IN ('g', 'ml') THEN
    RAISE EXCEPTION 'Näringsvärden anges per 100 g eller 100 ml' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.kcal IS NULL OR NEW.kcal < 0 OR NEW.kcal > 900
     OR least(NEW.protein_g, NEW.carbohydrate_g, NEW.sugar_g, NEW.fat_g, NEW.saturated_fat_g, NEW.fiber_g, NEW.salt_g, NEW.added_sugar_g) < 0
     OR greatest(NEW.protein_g, NEW.carbohydrate_g, NEW.sugar_g, NEW.fat_g, NEW.saturated_fat_g, NEW.fiber_g, NEW.salt_g, NEW.added_sugar_g) > 100
     OR coalesce(NEW.protein_g, 0) + coalesce(NEW.carbohydrate_g, 0) + coalesce(NEW.fat_g, 0) > 101
     OR NEW.sugar_g > coalesce(NEW.carbohydrate_g, 100) + 0.5
     OR NEW.saturated_fat_g > coalesce(NEW.fat_g, 100) + 0.5
     OR NEW.sodium_mg < 0 OR NEW.sodium_mg > 40000 THEN
    RAISE EXCEPTION 'Kontrollera näringsvärdena. Något värde är orimligt för 100 g.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_user_nutrition ON public.food_nutrition;
CREATE TRIGGER guard_user_nutrition BEFORE INSERT OR UPDATE ON public.food_nutrition
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_nutrition();

-- Admins verify a shared product; the creator cannot.
CREATE OR REPLACE FUNCTION public.verify_user_food(p_food_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Endast admin' USING ERRCODE = 'insufficient_privilege'; END IF;
  UPDATE foods SET status = 'verified' WHERE id = p_food_id AND status = 'user_created';
END $$;
REVOKE ALL ON FUNCTION public.verify_user_food(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_user_food(uuid) TO authenticated;

-- Product photos: public read, each user writes only to their own folder, small webp/jpeg files.
DO $storage$
BEGIN
 IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
  RAISE NOTICE 'Storage schema absent; skipping food-images bucket.';
 ELSE
  INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('food-images', 'food-images', true, 1048576, ARRAY['image/webp', 'image/jpeg'])
  ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 1048576, allowed_mime_types = ARRAY['image/webp', 'image/jpeg'];
  DROP POLICY IF EXISTS viktio_food_images_read ON storage.objects;
  CREATE POLICY viktio_food_images_read ON storage.objects FOR SELECT TO public USING (bucket_id = 'food-images');
  DROP POLICY IF EXISTS viktio_food_images_insert ON storage.objects;
  CREATE POLICY viktio_food_images_insert ON storage.objects FOR INSERT TO authenticated
   WITH CHECK (bucket_id = 'food-images' AND (storage.foldername(name))[1] = auth.uid()::text);
  DROP POLICY IF EXISTS viktio_food_images_update ON storage.objects;
  CREATE POLICY viktio_food_images_update ON storage.objects FOR UPDATE TO authenticated
   USING (bucket_id = 'food-images' AND (storage.foldername(name))[1] = auth.uid()::text)
   WITH CHECK (bucket_id = 'food-images' AND (storage.foldername(name))[1] = auth.uid()::text);
  DROP POLICY IF EXISTS viktio_food_images_delete ON storage.objects;
  CREATE POLICY viktio_food_images_delete ON storage.objects FOR DELETE TO authenticated
   USING (bucket_id = 'food-images' AND (storage.foldername(name))[1] = auth.uid()::text);
 END IF;
END $storage$;

NOTIFY pgrst, 'reload schema';
