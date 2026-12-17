import { describe, expect, it } from 'vitest';
import { calculateFoodPoints, calculatePointsFromNutrition, calculatePointsPer100g, getPointEngineConfig } from '../points';

const base = { calories: 0, protein: 0, carbohydrates: 0, sugar: 0, fat: 0, saturatedFat: 0, fiber: 0, sodium: 0 };
const nutrition = {
  id: 'n', food_id: 'f', kcal: 370, protein_g: 12, carbohydrate_g: 60, sugar_g: 1.2, fat_g: 7,
  saturated_fat_g: 1.3, fiber_g: 10, sodium_mg: 5, salt_g: 0, per_amount: 100, unit: 'g',
};

describe('calculateFoodPoints', () => {
  it('returns 0 for zero-point foods and honours manual points', () => {
    expect(calculateFoodPoints({ ...base, calories: 500, zeroPoint: true })).toBe(0);
    expect(calculateFoodPoints({ ...base, calories: 500, manualPoints: 4 })).toBe(4);
  });

  it('penalises sugar and saturated fat and rewards protein', () => {
    const plain = calculateFoodPoints({ ...base, calories: 200 });
    expect(calculateFoodPoints({ ...base, calories: 200, sugar: 20 })).toBeGreaterThan(plain!);
    expect(calculateFoodPoints({ ...base, calories: 200, saturatedFat: 10 })).toBeGreaterThan(plain!);
    expect(calculateFoodPoints({ ...base, calories: 200, protein: 20 })).toBeLessThan(plain!);
  });

  it('never goes negative', () => {
    expect(calculateFoodPoints({ ...base, calories: 10, protein: 30, fiber: 20 })).toBe(0);
  });
});

describe('calculatePointsFromNutrition', () => {
  it('scales linearly with weight', () => {
    const per100 = calculatePointsFromNutrition(nutrition, 100);
    expect(calculatePointsFromNutrition(nutrition, 200)).toBeCloseTo(per100! * 2, 0);
    expect(per100).toBeGreaterThan(9);
    expect(per100).toBeLessThan(13);
  });
});


it('respects zero coefficients instead of applying defaults', () => {
  const config = getPointEngineConfig();
  const rules = { ...config.rules, calorie_weight: 0, protein_weight: 0, sugar_weight: 0,
    saturated_fat_weight: 0, fat_weight: 0, fiber_weight: 0, sodium_weight: 0 };
  expect(calculateFoodPoints({ ...base, calories: 300, protein: 10, sugar: 20, fat: 10,
    saturatedFat: 5, fiber: 3, sodium: 100, config: { ...config, rules } })).toBe(0);
});
it('normalizes per_amount when calculating points per 100 g', () => {
  const n = { ...nutrition, kcal: 100, protein_g: 0, carbohydrate_g: 0, sugar_g: 0, fat_g: 0,
    saturated_fat_g: 0, fiber_g: 0, sodium_mg: 0, per_amount: 50 };
  expect(calculatePointsPer100g(n)).toBe(6);
  expect(calculatePointsFromNutrition(n, 50)).toBe(3);
});

import { V2_CONFIG, DEFAULT_CONFIG, isZeroPointForVersion } from '../points';
it('v2 rewards protein/fiber more and charges extra for known added sugar and saturated fat', () => {
  const params = { ...base, calories: 200, protein: 20, fiber: 5 };
  expect(calculateFoodPoints({ ...params, config: V2_CONFIG })).toBeLessThan(calculateFoodPoints({ ...params, config: DEFAULT_CONFIG })!);
  expect(calculateFoodPoints({ ...params, addedSugar: 10, config: V2_CONFIG })).toBeCloseTo(calculateFoodPoints({ ...params, config: V2_CONFIG })! + .8);
  expect(calculateFoodPoints({ ...params, saturatedFat: 10, config: V2_CONFIG })).toBeCloseTo(calculateFoodPoints({ ...params, config: V2_CONFIG })! + .7);
});
it('v2 does not reuse legacy manual/zero exemptions for fruit, eggs, fish or poultry', () => {
  for (const category of ['frukt', 'agg', 'fisk', 'kycklingbrost', 'baljvaxter', 'mejeri_latt']) {
    expect(isZeroPointForVersion(true, V2_CONFIG, category, 'Test')).toBe(false);
    expect(calculateFoodPoints({ ...base, calories: 100, zeroPoint: true, manualPoints: 0, category, config: V2_CONFIG })).toBeGreaterThan(0);
  }
  expect(calculateFoodPoints({ ...base, calories: 30, zeroPoint: true, category: 'gronsaker', name: 'Broccoli', config: V2_CONFIG })).toBe(0);
});
it('v2 preserves missing energy and uses the per-100g floor before scaling', () => {
  const n = { ...nutrition, kcal: 0, protein_g: 0, sugar_g: 0, fat_g: 0, saturated_fat_g: 0, fiber_g: 0, sodium_mg: 0 };
  expect(calculatePointsPer100g({ ...n, kcal: null }, false, null, V2_CONFIG)).toBeNull();
  expect(calculatePointsFromNutrition(n, 200, false, null, V2_CONFIG)).toBe(0);
});
it('v1 keeps rounding only after scaling a portion', () => {
  const n = { ...nutrition, kcal: 101, protein_g: 0, sugar_g: 0, fat_g: 0, saturated_fat_g: 0, fiber_g: 0, sodium_mg: 0 };
  expect(calculatePointsFromNutrition(n, 200, false, null, DEFAULT_CONFIG)).toBe(6.1);
});
it('v2 scales the lean-food interval for dried legumes and egg yolk instead of capping them like cooked ones', () => {
  const dry = { ...base, calories: 339, protein: 24, fiber: 11, fat: 1.6, category: 'baljvaxter', name: 'Linser torkade', config: V2_CONFIG };
  const pts = calculateFoodPoints(dry)!;
  expect(pts).toBeGreaterThan(2.5);
  expect(pts).toBeLessThanOrEqual(2.5 * 339 / 120 + 1e-6);
  const cooked = { ...dry, calories: 116, protein: 9, fiber: 4, fat: 0.4, name: 'Linser kokta' };
  expect(calculateFoodPoints(cooked)!).toBeLessThanOrEqual(2.5);
});
