import { expect, it } from 'vitest';
import { nutrientNumber, toSql } from '../../../../scripts/livsmedelsverket.mjs';
it('preserves actual zeros and emits null for invalid or missing source values', () => {
  expect(nutrientNumber(0)).toBe(0);
  expect(nutrientNumber('1,5')).toBe(1.5);
  for (const value of [undefined, null, '', ' ', 'unknown', -1, Infinity, NaN, true]) expect(nutrientNumber(value)).toBeNull();
  const sql = toSql([{ nummer: 1, name: 'Test', group: null, nutrition: { kcal: 0, protein_g: 'bad' } }]);
  expect(sql).toContain('false, 0, NULL, NULL');
  expect(sql).not.toContain('DELETE FROM food_nutrition');
  expect(sql).toContain('UPDATE food_nutrition');
  expect(sql).toContain('WHERE NOT EXISTS');
});
