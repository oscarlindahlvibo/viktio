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

/** Inactive proposal. Unknown added sugar stays unknown in source data and contributes 0 here. */
export const V2_CONFIG: PointEngineConfig = { version: 'v2', rules: {
  ...DEFAULT_CONFIG.rules, protein_weight: -0.06, fiber_weight: -0.08,
  added_sugar_weight: 0.08, saturated_fat_weight: 0.07, min_points: 0.1,
  vegetables_only_zero: 1,
} };
export function isZeroPointForVersion(zeroPoint: boolean, config: PointEngineConfig,
  category?: string, name = ''): boolean {
  if (config.version === 'v1') return zeroPoint;
  return zeroPoint && config.rules.vegetables_only_zero === 1 && ['gronsaker', 'svamp'].includes(category ?? '')
    && !/(potatis|avokado|avocado|oliv)/i.test(name);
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

  const pts = Math.max(raw, r.min_points ?? 0);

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
    zeroPoint,
    manualPoints,
    config: config.version === 'v1' ? config : { ...config, rules: {
      ...config.rules, min_points: (config.rules.min_points ?? 0) * weightG / 100,
    } },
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
