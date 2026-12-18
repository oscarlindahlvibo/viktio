import { describe, expect, it } from 'vitest';
import { customNutrition } from './custom-food-form';

describe('customNutrition', () => {
  it('reads Swedish decimals and converts salt to sodium', () => {
    const result = customNutrition({ kcal: '77', fat_g: '2,7', carbohydrate_g: '11', sugar_g: '10,5', protein_g: '3', salt_g: '0,1' });
    expect(result).toEqual({ nutrition: expect.objectContaining({ kcal: 77, fat_g: 2.7, sugar_g: 10.5, sodium_mg: 40, per_amount: 100, unit: 'g' }) });
  });
  it('requires energy and sugar', () => {
    expect(customNutrition({ kcal: '77' })).toHaveProperty('error');
  });
  it('rejects values that cannot fit in 100 g', () => {
    expect(customNutrition({ kcal: '1200', sugar_g: '0' })).toHaveProperty('error');
    expect(customNutrition({ kcal: '300', sugar_g: '20', carbohydrate_g: '10' })).toHaveProperty('error');
    expect(customNutrition({ kcal: '300', sugar_g: '0', fat_g: '60', protein_g: '50' })).toHaveProperty('error');
  });
});
