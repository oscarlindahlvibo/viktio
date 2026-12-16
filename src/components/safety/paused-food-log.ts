import { calculatePointsFromNutrition } from '@/lib/points';
import type { FoodNutrition, PointEngineConfig } from '@/lib/types';

export function pausedFoodLogNutrition(
  nutrition: FoodNutrition,
  weight: number,
  zeroPoint: boolean,
  manualPoints: number | null,
  config?: PointEngineConfig,
) {
  const scale = weight / nutrition.per_amount;
  return {
    kcal: Math.round(nutrition.kcal * scale),
    protein_g: Math.round(nutrition.protein_g * scale),
    carbohydrate_g: Math.round(nutrition.carbohydrate_g * scale),
    fat_g: Math.round(nutrition.fat_g * scale),
    fiber_g: Math.round(nutrition.fiber_g * scale),
    points: calculatePointsFromNutrition(nutrition, weight, zeroPoint, manualPoints, config),
    nutrition_snapshot: nutrition,
  };
}
