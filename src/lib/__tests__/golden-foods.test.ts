import { expect, it } from 'vitest';
import golden from '../__fixtures__/golden-foods.json';
import { calculatePointsPer100g, calculatePointsFromNutrition, getPointEngineConfig, formatPoints } from '../points';

it.each(golden.cases)('$name matches the independent v1 reference ±0.05', c => {
  const config = getPointEngineConfig();
  const result = calculatePointsPer100g({ id: '', food_id: '', ...c.nutrition }, false, undefined,
    { ...config, rules: { ...config.rules, ...c.rules } } as typeof config);
  expect(result).not.toBeNull();
  expect(Math.abs(result! - c.expected)).toBeLessThanOrEqual(0.05);
});
it('has at least 40 food and 10 recipe references', () => {
  expect(golden.cases.filter(c => c.kind === 'food').length).toBeGreaterThanOrEqual(40);
  expect(golden.cases.filter(c => c.kind === 'recipe').length).toBeGreaterThanOrEqual(10);
});
it('unknown energy stays unknown, missing other nutrients count as zero and overrides still win', () => {
  const n = { id: '', food_id: '', ...golden.cases[0].nutrition, kcal: null };
  expect(calculatePointsPer100g(n)).toBeNull();
  expect(formatPoints(null)).toBe('Okänt');
  expect(calculatePointsPer100g(n, true)).toBe(0);
  expect(calculatePointsPer100g(n, false, 4)).toBe(4);
  expect(calculatePointsPer100g({ ...n, kcal: 100, protein_g: null, sugar_g: null, fat_g: null,
    saturated_fat_g: null, fiber_g: null, sodium_mg: null })).toBe(3);
  expect(calculatePointsFromNutrition({ ...n, kcal: 100, per_amount: 0 }, 100)).toBeNull();
});
