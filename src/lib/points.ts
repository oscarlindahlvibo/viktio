import type { PointEngineConfig, FoodNutrition } from './types';

export const DEFAULT_CONFIG: PointEngineConfig = {
  version: 'v1',
  rules: {
    calorie_weight: 0.03,
    protein_weight: -0.012,
    sugar_weight: 0.04,
    saturated_fat_weight: 0.035,
    fat_weight: 0.018,
    fiber_weight: -0.02,
    sodium_weight: 0.0008,
    min_points: 0,
    round_precision: 1,
    points_per_100g_divisor: 1,
  daily_budget_base: 30,
    daily_budget_protein_adj: 0,
    daily_budget_activity_adj: 0,
  },
};

/** Calibrated v2. Category adjustments are product rules, not nutrition facts. */
export const V2_CONFIG: PointEngineConfig = { version: 'v2', rules: {
  ...DEFAULT_CONFIG.rules, protein_weight: -0.10, fiber_weight: -0.12,
  added_sugar_weight: 0.08, saturated_fat_weight: 0.07, min_points: 0.1,
  vegetables_only_zero: 1,
} };
export function isZeroPointForVersion(zeroPoint: boolean, config: PointEngineConfig,
  category?: string, name = ''): boolean {
  if (config.version === 'v1') return zeroPoint;
  return ['gronsaker', 'svamp'].includes(category ?? '')
    && !/(potatis|avokado|avocado|oliv)/i.test(name);
}

/** Approved categories only; names exclude energy-dense exceptions, never grant a category. */
export function calibrateV2(raw: number, kcal: number, protein: number, fat: number,
  category = '', name = ''): number {
  if (kcal < 5 - 1e-8) return 0;
  let bounds: [number, number] | undefined;
  if (['gronsaker', 'svamp'].includes(category) && !/(potatis|avokado|avocado|oliv)/i.test(name)) return 0;
  if (category === 'frukt') bounds = [0.3, 1.5];
  else if (['kycklingbrost', 'kalkonbrost', 'agg', 'baljvaxter', 'mejeri_latt'].includes(category)) {
    // The interval is set for ready-to-eat foods (~120 kcal/100 g). Dried legumes and egg yolk are
    // about three times as energy-dense, so the interval scales with energy to match per kcal.
    const scale = kcal >= 250 - 1e-8 ? kcal / 120 : 1;
    bounds = [0.5 * scale, 2.5 * scale];
  }
  else if (category === 'fisk') bounds = fat >= 8 - 1e-8 ? [2.5, 4.5] : [0.5, 2.5];
  else if (category === 'potatis' || (['pasta_ris', 'spannmal'].includes(category) && kcal < 180 - 1e-8)) bounds = [2, 4];
  else if (['kott', 'flask'].includes(category)) bounds = [4, 8];
  else if (['brod', 'spannmal'].includes(category)) bounds = [6, 10];
  else if (category === 'mejeri') bounds = fat >= 60 - 1e-8 ? [22, 30] : fat >= 8 - 1e-8 ? [8, 12] : [0.5, 2.5];
  else if (['sotsaker', 'snacks'].includes(category)) bounds = [14, 20];
  else if (category === 'fett_olja' || (category === 'sas_dressing' && fat >= 60 - 1e-8)) bounds = [22, 30];
  else if (category === 'drycker') bounds = [2, 3];
  // Protein bars and nuts must not become cheap through protein/fibre deductions.
  const floor = kcal >= 350 - 1e-8 ? Math.max(kcal * 0.025, protein >= 20 - 1e-8 ? 14 : 0) : 0.1;
  const adjusted = Math.max(raw, floor, category === 'snabbmat' ? kcal * 0.036 : 0);
  return bounds ? Math.min(bounds[1], Math.max(bounds[0], adjusted)) : adjusted;
}

let cachedConfig: PointEngineConfig | null = null;

export function setPointEngineConfig(config: PointEngineConfig) {
  cachedConfig = config;
}

export function getPointEngineConfig(): PointEngineConfig {
  return cachedConfig || DEFAULT_CONFIG;
}

export function calculateFoodPoints(params: {
  calories: number | null;
  protein: number | null;
  carbohydrates: number | null;
  sugar: number | null;
  fat: number | null;
  saturatedFat: number | null;
  fiber: number | null;
  sodium: number | null;
  servingSize?: number;
  category?: string;
  name?: string;
  addedSugar?: number | null;
  zeroPoint?: boolean;
  manualPoints?: number | null;
  config?: PointEngineConfig;
}): number | null {
  const config = params.config || getPointEngineConfig();
  if (isZeroPointForVersion(params.zeroPoint ?? false, config, params.category, params.name)) return 0;
  if (config.version === 'v1' && params.manualPoints != null && params.manualPoints >= 0) return params.manualPoints;

  if (params.calories == null) return null;
  const r = config.rules;

  const per100g = params.servingSize
    ? {
        calories: (params.calories / params.servingSize) * 100,
        protein: ((params.protein ?? 0) / params.servingSize) * 100,
        sugar: ((params.sugar ?? 0) / params.servingSize) * 100,
        fat: ((params.fat ?? 0) / params.servingSize) * 100,
        saturatedFat: ((params.saturatedFat ?? 0) / params.servingSize) * 100,
        fiber: ((params.fiber ?? 0) / params.servingSize) * 100,
        sodium: ((params.sodium ?? 0) / params.servingSize) * 100,
      }
    : {
        calories: params.calories,
        protein: params.protein ?? 0,
        sugar: params.sugar ?? 0,
        fat: params.fat ?? 0,
        saturatedFat: params.saturatedFat ?? 0,
        fiber: params.fiber ?? 0,
        sodium: params.sodium ?? 0,
      };

  const raw =
    (params.addedSugar ?? 0) / (params.servingSize || 100) * 100 * (r.added_sugar_weight ?? 0) +
    per100g.calories * (r.calorie_weight ?? 0.03) +
    per100g.protein * (r.protein_weight ?? -0.012) +
    per100g.sugar * (r.sugar_weight ?? 0.04) +
    per100g.saturatedFat * (r.saturated_fat_weight ?? 0.035) +
    per100g.fat * (r.fat_weight ?? 0.018) +
    per100g.fiber * (r.fiber_weight ?? -0.02) +
    per100g.sodium * (r.sodium_weight ?? 0.0008);

  const pts = config.version === 'v2'
    ? calibrateV2(raw, per100g.calories, per100g.protein, per100g.fat, params.category, params.name)
    : Math.max(raw, r.min_points ?? 0);

  const actualServing = params.servingSize || 100;
  const factor = actualServing / 100;
  const points = pts * factor;

  const precision = r.round_precision ?? 1;
  // Match PostgreSQL numeric rounding at decimal ties despite binary floating-point noise.
  const scaled = points * Math.pow(10, precision);
  return Math.round(scaled + Number.EPSILON * Math.max(1, Math.abs(scaled)) * 4) / Math.pow(10, precision);
}

export function calculatePointsFromNutrition(
  nutrition: FoodNutrition,
  weightG: number,
  zeroPoint: boolean = false,
  manualPoints?: number | null,
  config: PointEngineConfig = getPointEngineConfig(),
  food?: { category?: string; name?: string },
): number | null {
  if (isZeroPointForVersion(zeroPoint, config, food?.category ?? nutrition.food_category, food?.name ?? nutrition.food_name)) return 0;
  if (config.version === 'v1' && manualPoints != null && manualPoints >= 0) return manualPoints;

  if (nutrition.kcal == null || nutrition.per_amount == null || nutrition.per_amount <= 0) return null;

  if (weightG <= 0) return weightG === 0 ? 0 : null;
  const factor = weightG / nutrition.per_amount;
  return calculateFoodPoints({
    calories: nutrition.kcal * factor,
    protein: (nutrition.protein_g ?? 0) * factor,
    carbohydrates: (nutrition.carbohydrate_g ?? 0) * factor,
    sugar: (nutrition.sugar_g ?? 0) * factor,
    fat: (nutrition.fat_g ?? 0) * factor,
    saturatedFat: (nutrition.saturated_fat_g ?? 0) * factor,
    fiber: (nutrition.fiber_g ?? 0) * factor,
    sodium: (nutrition.sodium_mg ?? 0) * factor,
    addedSugar: (nutrition.added_sugar_g ?? 0) * factor,
    category: food?.category ?? nutrition.food_category,
    name: food?.name ?? nutrition.food_name,
    servingSize: config.version === 'v2' ? weightG : undefined,
    zeroPoint, manualPoints, config,
  });
}

export function calculatePointsPer100g(
  nutrition: FoodNutrition,
  zeroPoint: boolean = false,
  manualPoints?: number | null,
  config: PointEngineConfig = getPointEngineConfig(),
  food?: { category?: string; name?: string },
): number | null {
  if (isZeroPointForVersion(zeroPoint, config, food?.category ?? nutrition.food_category, food?.name ?? nutrition.food_name)) return 0;
  if (config.version === 'v1' && manualPoints != null && manualPoints >= 0) return manualPoints;

  return calculatePointsFromNutrition(nutrition, 100, zeroPoint, manualPoints, config, food);
}

export function formatPoints(points: number | null): string {
  if (points == null) return 'Okänt';
  if (points === 0) return '0';
  const rounded = Math.round(points * 10) / 10;
  return rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1);
}
