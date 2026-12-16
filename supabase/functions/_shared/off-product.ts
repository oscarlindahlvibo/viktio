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
  source: string;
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
  const kj = nutrient('energy-kj_100g') ?? nutrient('energy_100g');
  const kcal = nutrient('energy-kcal_100g') ?? (kj != null ? kj / 4.184 : null);
  if (kcal == null || (kcal === 0 && ['proteins_100g', 'fat_100g', 'carbohydrates_100g'].some(k => (nutrient(k) ?? 0) > 0))) return null;
  const rounded = (key: string): number | null => {
    const v = nutrient(key); return v == null ? null : Math.round(v * 10) / 10;
  };
  const sodium = nutrient('sodium_100g');
  const salt = nutrient('salt_100g');
  const img = (p.image_front_small_url as string) || (p.image_url as string) || null;
  const imageUrl = img ? (img.startsWith('http') ? img : `https://images.openfoodfacts.org/images/products${img}`) : null;

  return {
    name,
    brand: (Array.isArray(p.brands) ? p.brands.map((b) => String(b).trim()).join(', ') : (p.brands as string)) || null,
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
    serving_description: (p.serving_size as string) || null,
    source: 'openfoodfacts',
  };
}
