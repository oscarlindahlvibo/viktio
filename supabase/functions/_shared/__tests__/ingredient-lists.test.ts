import { expect, it } from 'vitest';
import lists from '../../../../src/lib/__fixtures__/ingredient-lists.json';
import { parseIngredient } from '../ingredients';
it.each(lists.map((lines, index) => ({ index, lines })))('ingredient list $index stays within 10% per row', ({ lines }) => {
  for (const [raw, grams] of lines) {
    const parsed = parseIngredient(String(raw));
    expect(parsed.grams).not.toBeNull();
    expect(Math.abs(parsed.grams! - Number(grams)) / Number(grams)).toBeLessThanOrEqual(0.1);
  }
});
