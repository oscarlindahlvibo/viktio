import { describe, expect, it } from 'vitest';
import { pausedFoodLogNutrition } from './paused-food-log';

describe('food logged while points are paused', () => {
  const nutrition = {
    id: 'nutrition', food_id: 'food', kcal: 120, protein_g: 5, carbohydrate_g: 20,
    sugar_g: 3, fat_g: 4, saturated_fat_g: 1, fiber_g: 2, sodium_mg: 10, salt_g: 0,
    per_amount: 80, unit: 'g',
  };

  it('scales actual nutrition and keeps the source and scoring data for later use', () => {
    expect(pausedFoodLogNutrition(nutrition, 40, false, 4)).toMatchObject({
      kcal: 60, protein_g: 3, carbohydrate_g: 10, fat_g: 2, fiber_g: 1, points: 4,
      nutrition_snapshot: nutrition,
    });
    expect(pausedFoodLogNutrition(nutrition, 40, true, null)?.points).toBe(0);
  });

  it('refuses unknown energy and counts other missing nutrients as zero', () => {
    expect(pausedFoodLogNutrition({ ...nutrition, kcal: null }, 40, false, null)).toBeNull();
    expect(pausedFoodLogNutrition({ ...nutrition, protein_g: null, fiber_g: null }, 40, false, null)).toMatchObject({
      kcal: 60, protein_g: 0, fiber_g: 0,
    });
  });
});
