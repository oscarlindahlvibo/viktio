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
