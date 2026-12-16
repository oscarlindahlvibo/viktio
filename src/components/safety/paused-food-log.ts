import { calculatePointsFromNutrition } from '@/lib/points';
import type { FoodNutrition, PointEngineConfig } from '@/lib/types';

const scaled = (value: number | null | undefined, scale: number) => Math.round((value ?? 0) * scale);

// Returns null when energy is unknown: such a food cannot be logged, even with points paused.
// Other missing nutrients count as 0, as in the points engine.
export function pausedFoodLogNutrition(
  nutrition: FoodNutrition,
  weight: number,
  zeroPoint: boolean,
  manualPoints: number | null,
  config?: PointEngineConfig,
) {
  if (nutrition.kcal == null || nutrition.per_amount == null || nutrition.per_amount <= 0) return null;
  const points = calculatePointsFromNutrition(nutrition, weight, zeroPoint, manualPoints, config);
  if (points == null) return null;
  const scale = weight / nutrition.per_amount;
  return {
    kcal: Math.round(nutrition.kcal * scale),
    protein_g: scaled(nutrition.protein_g, scale),
    carbohydrate_g: scaled(nutrition.carbohydrate_g, scale),
    fat_g: scaled(nutrition.fat_g, scale),
    fiber_g: scaled(nutrition.fiber_g, scale),
    points,
    nutrition_snapshot: nutrition,
  };
}
