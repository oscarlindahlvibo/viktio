import { describe, expect, it } from 'vitest';
import { mapOFFProduct } from '../off-product';
const product = (nutriments: Record<string, unknown>) => mapOFFProduct({ product_name: 'Mat', nutriments }, '123');
describe('OFF validation', () => {
  it.each(['proteins_100g', 'fat_100g', 'carbohydrates_100g'])('rejects zero energy with %s', key => {
    expect(product({ 'energy-kcal_100g': 0, [key]: 1 })).toBeNull();
  });
  it('accepts real zero energy and preserves missing nutrients', () => {
    expect(product({ 'energy-kcal_100g': 0 })).toMatchObject({ kcal: 0, fat_g: null, fiber_g: null, sodium_mg: null });
  });
  it('derives sodium from salt unless sodium is available, including zero', () => {
    expect(product({ 'energy-kcal_100g': 100, salt_100g: 1.5 })?.sodium_mg).toBe(600);
    expect(product({ 'energy-kcal_100g': 100, salt_100g: 1.5, sodium_100g: 0 })?.sodium_mg).toBe(0);
    expect(product({ 'energy-kcal_100g': 100, sodium_100g: 0.3 })?.sodium_mg).toBe(300);
  });
  it('converts kJ and rejects invalid or missing energy', () => {
    expect(product({ 'energy-kj_100g': 418.4 })?.kcal).toBe(100);
    for (const energy of [undefined, null, '', 'not a number', -1, Infinity]) {
      expect(product({ 'energy-kcal_100g': energy })).toBeNull();
    }
  });
});

it('rejects inconsistent energy, impossible macros and salt', () => {
  for (const n of [
    { 'energy-kcal_100g': 400, proteins_100g: 1, fat_100g: 1, carbohydrates_100g: 1 },
    { 'energy-kcal_100g': 100, proteins_100g: 101 },
    { 'energy-kcal_100g': 500, proteins_100g: 35, fat_100g: 35, carbohydrates_100g: 35, fiber_100g: 1 },
    { 'energy-kcal_100g': 100, carbohydrates_100g: 5, sugars_100g: 6 },
    { 'energy-kcal_100g': 100, fat_100g: 5, 'saturated-fat_100g': 6 },
    { 'energy-kcal_100g': 100, salt_100g: 101 },
  ]) expect(product(n)).toBeNull();
});
it('accepts energy within either tolerance and rejects values outside both', () => {
  const n = { proteins_100g: 10, fat_100g: 0, carbohydrates_100g: 15 };
  expect(product({ ...n, 'energy-kcal_100g': 140 })).not.toBeNull();
  expect(product({ ...n, 'energy-kcal_100g': 150 })).toBeNull();
  expect(product({ 'energy-kcal_100g': 884, proteins_100g: 0, fat_100g: 100, carbohydrates_100g: 0 })).not.toBeNull();
});
it('normalizes serving-only nutrients with an explicit serving mass', () => {
  const p = { product_name: 'Mat', serving_quantity: 50, last_modified_t: 123,
    nutriments: { 'energy-kj_serving': 418.4, proteins_serving: 2, fat_serving: 2, carbohydrates_serving: 18 } };
  expect(mapOFFProduct(p, '123')).toMatchObject({ kcal: 200, protein_g: 4, source_version: '123', status: 'imported' });
  expect(mapOFFProduct({ ...p, serving_quantity: undefined }, '123')).toBeNull();
});
it('rejects a known macro lower bound above energy even when another macro is unknown', () => {
  expect(product({ 'energy-kcal_100g': 100, proteins_100g: 50 })).toBeNull();
});
it('does not convert a serving volume into grams', () => {
  expect(mapOFFProduct({ product_name: 'Dryck', serving_quantity: 50, serving_quantity_unit: 'ml',
    nutriments: { 'energy-kcal_serving': 100 } }, '123')).toBeNull();
});
