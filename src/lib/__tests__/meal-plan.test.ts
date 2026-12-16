import { describe, expect, it } from 'vitest';
import { copyWeekItems, dayPoints, mondayOf, plannedRecipePortions, shoppingCheckKey, shoppingItems, weekDates, type PlanItem } from '../meal-plan';

const item: PlanItem = {
  id: 'måndag', meal_plan_id: 'förra', day_of_week: 0, meal_type: 'breakfast',
  recipe_id: 'A', food_id: null, saved_meal_id: null, name: 'Gröt', points: 2.25, diary_rows: null,
};

describe('veckoplan', () => {
  it('håller måndag till söndag över årsskiftet och vid sommartidsbyte', () => {
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(weekDates('2026-12-28')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
    expect(weekDates('2026-03-23').at(-1)).toBe('2026-03-29');
  });

  it('summerar alla måltider på samma dag inklusive nollpoängsrader', () => {
    expect(dayPoints([item, { ...item, points: 3.5 }, { ...item, day_of_week: 6, points: 4 },
      { ...item, day_of_week: 1, points: 0 }])).toEqual([5.75, 0, 0, 0, 0, 0, 4]);
  });

  it('kopierar till ny vecka med samma position och en stabil kopieringsnyckel', () => {
    const sunday = { ...item, id: 'söndag', day_of_week: 6, meal_type: 'dinner' as const };
    const copy = copyWeekItems([item, sunday], 'ny');
    expect(copy).toMatchObject([
      { meal_plan_id: 'ny', copied_from: 'måndag', day_of_week: 0, meal_type: 'breakfast', points: 2.25 },
      { meal_plan_id: 'ny', copied_from: 'söndag', day_of_week: 6, meal_type: 'dinner', points: 2.25 },
    ]);
    expect(copy[0]).not.toHaveProperty('id');
    expect(copyWeekItems([item], 'ny')).toEqual(copy.slice(0, 1));
    expect(item.meal_plan_id).toBe('förra');
  });

  it('väger samman delade ingredienser efter antal portioner, även i sparade måltider', () => {
    const meal: PlanItem = {
      ...item, id: 'måltid', recipe_id: null, saved_meal_id: 'sparad',
      diary_rows: [{
        recipe_id: 'B', food_id: null, saved_meal_id: 'sparad', name: 'Soppa',
        quantity: 3, unit: 'portioner', weight_g: null, points: 5, kcal: 400, protein_g: 28,
        carbohydrate_g: 35, fat_g: 8, fiber_g: 2, engine_version_id: null, nutrition_snapshot: null,
      }],
    };
    const oats = { food_id: 'oats', food: { name: 'Havregryn', category: { name: 'Skafferi' } }, raw_text: null };
    const raw = { food_id: null, food: null, raw_text: 'Smaka av med basilika' };
    const rows = shoppingItems(plannedRecipePortions([item, meal]), new Map([['A', 2], ['B', 4]]), [
      { ...oats, recipe_id: 'A', weight_g: 120 },
      { ...oats, recipe_id: 'B', weight_g: 80 },
      { ...raw, recipe_id: 'A', weight_g: null },
      { ...raw, raw_text: 'Ignorerad rad', recipe_id: 'A', weight_g: 0 },
    ]);
    expect(rows).toEqual([
      { key: 'oats', name: 'Havregryn', category: 'Skafferi', grams: 120, incomplete: false },
      { key: 'raw:smaka av med basilika', name: 'Smaka av med basilika', category: 'Övrigt', grams: null, incomplete: true },
    ]);
    expect(shoppingCheckKey(rows[0])).not.toBe(shoppingCheckKey({ ...rows[0], grams: 130 }));
  });
});

import { vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../supabase/client', () => ({ supabase: { rpc } }));
import { refreshPlanItem } from '../meal-plan';
it('refreshes plan values through the current user/version calculation', async () => {
  rpc.mockResolvedValueOnce({ data: item });
  expect(await refreshPlanItem(item.id)).toEqual(item);
  expect(rpc).toHaveBeenLastCalledWith('refresh_meal_plan_item', { p_item: item.id });
  rpc.mockResolvedValueOnce({ data: null });
  await expect(refreshPlanItem(item.id)).rejects.toThrow('Planraden kunde inte läsas');
  rpc.mockResolvedValueOnce({ error: new Error('offline') });
  await expect(refreshPlanItem(item.id)).rejects.toThrow('offline');
});
