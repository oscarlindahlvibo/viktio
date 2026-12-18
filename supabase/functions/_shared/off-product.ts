export function mapOFFProduct(
  p: Record<string, unknown>,
  barcode: string,
): {
  name: string;
  brand: string | null;
  image_url: string | null;
  package_size: string | null;
  barcode: string;
  kcal: number;
  protein_g: number | null;
  carbohydrate_g: number | null;
  fat_g: number | null;
  saturated_fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  per_amount: number;
  serving_description: string | null;
  unit: 'g';
  source: string;
  source_version: string | null;
  source_fetched_at: string;
  status: 'imported';
  salt_g: number | null;
} | null {
  const name = String(p.product_name || '').trim();
  if (!name) return null;

  const n = (p.nutriments || {}) as Record<string, unknown>;
  const nutrient = (key: string): number | null => {
    const v = n[key];
    if ((typeof v !== 'number' && typeof v !== 'string') || String(v).trim() === '') return null;
    const num = Number(v);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };
  // OFF serving quantities are grams; never infer a mass from a free-text label.
  const servingUnit = String(p.serving_quantity_unit ?? 'g').toLowerCase();
  const serving = servingUnit === 'g' ? Number(p.serving_quantity) : NaN;
  const value = (key: string): number | null => {
    const per100 = nutrient(`${key}_100g`);
    if (per100 != null) return per100;
    const portion = nutrient(`${key}_serving`);
    return portion != null && Number.isFinite(serving) && serving > 0 ? portion * 100 / serving : null;
  };
  const kj = value('energy-kj') ?? value('energy');
  const kcal = value('energy-kcal') ?? (kj != null ? kj / 4.184 : null);
  if (kcal == null || (kcal === 0 && ['proteins_100g', 'fat_100g', 'carbohydrates_100g'].some(k => (value(k.replace('_100g', '')) ?? 0) > 0))) return null;
  const protein = value('proteins'), fat = value('fat'), carbs = value('carbohydrates'), fiber = value('fiber');
  const sugar = value('sugars'), sat = value('saturated-fat'), saltValue = value('salt');
  if ([protein, fat, carbs, fiber, sugar, sat].some(v => v != null && v > 100)) return null;
  if ((protein ?? 0) + (fat ?? 0) + (carbs ?? 0) + (fiber ?? 0) > 105) return null;
  if (sugar != null && carbs != null && sugar > carbs) return null;
  if (sat != null && fat != null && sat > fat) return null;
  if (saltValue != null && saltValue > 100) return null;
  // Known macros are a lower bound. Missing macros cannot prove excess declared energy.
  const macroEnergy = 4 * (protein ?? 0) + 4 * (carbs ?? 0) + 9 * (fat ?? 0);
  const tolerance = Math.max(40, kcal * 0.25);
  if (macroEnergy - kcal > tolerance) return null;
  if (protein != null && fat != null && carbs != null && kcal - macroEnergy > tolerance) return null;
  const rounded = (key: string): number | null => {
    const v = value(key.replace('_100g', '')); return v == null ? null : Math.round(v * 10) / 10;
  };
  const sodium = value('sodium');
  const salt = value('salt');
  const img = (p.image_front_small_url as string) || (p.image_url as string) || null;
  const imageUrl = img ? (img.startsWith('http') ? img : `https://images.openfoodfacts.org/images/products${img}`) : null;

  return {
    name,
    brand: (Array.isArray(p.brands) ? p.brands.map((b) => String(b).trim().replace(/^[a-z]{2}:/, '')).filter(Boolean).join(', ') : String(p.brands ?? '').replace(/^[a-z]{2}:/, '')) || null,
    image_url: imageUrl,
    package_size: (p.quantity as string) || null,
    barcode,
    kcal: Math.round(kcal),
    protein_g: rounded('proteins_100g'),
    carbohydrate_g: rounded('carbohydrates_100g'),
    fat_g: rounded('fat_100g'),
    saturated_fat_g: rounded('saturated-fat_100g'),
    fiber_g: rounded('fiber_100g'),
    sugar_g: rounded('sugars_100g'),
    // Open Food Facts reports sodium in grams.
    sodium_mg: sodium != null ? Math.round(sodium * 1000) : salt != null ? Math.round(salt * 400) : null,
    per_amount: 100,
    unit: 'g',
    serving_description: (p.serving_size as string) || null,
    source: 'openfoodfacts',
    status: 'imported',
    salt_g: salt,
    source_version: p.last_modified_t != null ? String(p.last_modified_t) : null,
    source_fetched_at: new Date().toISOString(),
  };
}
