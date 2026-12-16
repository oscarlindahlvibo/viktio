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
