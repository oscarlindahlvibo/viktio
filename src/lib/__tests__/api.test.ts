import { beforeEach, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { rpc } }));
import { copyFoodLog, getFoodSourceInfo, getRecentFoods, searchLocalFoods } from '../api';
beforeEach(() => rpc.mockReset());
it('uses the exact RPC names, arguments and return contracts', async () => {
  rpc.mockResolvedValueOnce({ data: 2, error: null });
  expect(await copyFoodLog('2026-12-01', '2026-12-02', 'lunch')).toBe(2);
  expect(rpc).toHaveBeenLastCalledWith('copy_food_log', { p_from: '2026-12-01', p_to: '2026-12-02', p_meal: 'lunch' });
  rpc.mockResolvedValueOnce({ data: [], error: null });
  expect(await getRecentFoods()).toEqual([]);
  expect(rpc).toHaveBeenLastCalledWith('recent_foods', { p_limit: 20 });
  rpc.mockResolvedValueOnce({ data: [], error: null });
  expect(await searchLocalFoods('mjölk')).toEqual([]);
  expect(rpc).toHaveBeenLastCalledWith('search_foods', { p_query: 'mjölk', p_limit: 30 });
  rpc.mockResolvedValueOnce({ data: [], error: null });
  expect(await getFoodSourceInfo('food')).toBeNull();
  expect(rpc).toHaveBeenLastCalledWith('food_source_info', { p_food_id: 'food' });
});
it('propagates RPC errors instead of presenting empty success', async () => {
  const error = new Error('RPC failed');
  rpc.mockResolvedValue({ data: null, error });
  for (const action of [() => getRecentFoods(), () => copyFoodLog('a', 'b'),
    () => searchLocalFoods('mjölk'), () => getFoodSourceInfo('food')])
    await expect(action()).rejects.toBe(error);
});

import { getRecipePointsForUser, saveIngredientCorrection } from '../api';
it('saves personal ingredient corrections and reads user-specific recipe totals', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: null });
  await saveIngredientCorrection('ingredient', 'food', 125);
  expect(rpc).toHaveBeenLastCalledWith('save_ingredient_correction', { p_ingredient_id: 'ingredient', p_food_id: 'food', p_weight_g: 125 });
  const personal = { total_points: 10, engine_version_id: 'engine', ingredients: [] };
  rpc.mockResolvedValueOnce({ data: personal, error: null });
  expect(await getRecipePointsForUser('recipe')).toBe(personal);
  expect(rpc).toHaveBeenLastCalledWith('recipe_points_for_user', { p_recipe_id: 'recipe' });
});
it('rejects invalid weights before RPC and propagates personal-recipe failures', async () => {
  for (const weight of [0, -1, NaN, Infinity, 100001]) await expect(saveIngredientCorrection('i', 'f', weight)).rejects.toThrow();
  expect(rpc).not.toHaveBeenCalled();
  const error = new Error('RPC denied'); rpc.mockResolvedValue({ data: null, error });
  await expect(saveIngredientCorrection('i', 'f', 100)).rejects.toBe(error);
  await expect(getRecipePointsForUser('recipe')).rejects.toBe(error);
});

import { loadActivePointEngine } from '../api';
it('loads the selected engine atomically and refuses missing configuration', async () => {
  const engine = { id: 'v2-id', version: 'v2', rules: { calorie_weight: .03 } };
  rpc.mockResolvedValueOnce({ data: engine });
  expect(await loadActivePointEngine()).toEqual({ config: { version: 'v2', rules: engine.rules }, engineVersionId: engine.id });
  rpc.mockResolvedValueOnce({ data: null });
  await expect(loadActivePointEngine()).rejects.toThrow('Poängmotorn kunde inte läsas');
  rpc.mockResolvedValueOnce({ error: new Error('offline') });
  await expect(loadActivePointEngine()).rejects.toThrow('offline');
});
