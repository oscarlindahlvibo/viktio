import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addQuickFood, copyFoodLog, deleteFoodLogRows, foodLogAmounts, foodLogPoints, getFoodFavorites,
  getRecentFoods, nutrientLabel, portionGrams, scaleLogEntry, searchFoodMatches, writeFoodFavorite,
} from '../food-log';
import { formatPoints } from '../points';
import type { FoodLogEntry } from '../types';

const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('../supabase/client', () => ({ supabase: { from, rpc } }));

function query(result: object) {
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    then: (resolve: (value: object) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

const context = { date: '2026-12-16', meal: 'lunch' } as const;
const entry: FoodLogEntry = {
  id: 'existing', user_id: 'user', food_id: null, recipe_id: 'recipe', saved_meal_id: null,
  name: 'Soppa', meal_type: 'dinner', quantity: 2, unit: 'portioner', weight_g: null,
  kcal: 400, protein_g: 15, carbohydrate_g: 20, fat_g: 5, fiber_g: 3, points: 7.4,
  engine_version_id: null, nutrition_snapshot: null, logged_at: '2026-12-14',
  created_at: '2026-12-14T20:00:00Z',
};

beforeEach(() => {
  from.mockReset();
  rpc.mockReset();
});

describe('matloggens Supabase-anrop', () => {
  it('hämtar senaste med mängd, enhet och måltid och hanterar saknad RPC', async () => {
    rpc.mockResolvedValueOnce({ data: [entry] })
      .mockResolvedValueOnce({ error: { code: 'PGRST202' } });
    expect(await getRecentFoods(8)).toEqual([entry]);
    expect(rpc).toHaveBeenCalledWith('recent_foods', { p_limit: 8 });
    expect(await getRecentFoods(8)).toBeNull();
  });

  it('behåller lokala sökresultat i RPC:ns ordning och kan falla tillbaka vid fel', async () => {
    rpc.mockResolvedValueOnce({ data: [{ id: 'b', serving_size_g: 80 }, { id: 'a' }] })
      .mockResolvedValueOnce({ error: { code: 'PGRST202' } });
    expect(await searchFoodMatches('äpple', 20)).toMatchObject([{ id: 'b', serving_size_g: 80 }, { id: 'a' }]);
    expect(rpc).toHaveBeenCalledWith('search_foods', { p_query: 'äpple', p_limit: 20 });
    expect(await searchFoodMatches('äpple', 20)).toBeNull();
  });

  it('läser egna favoriter och sparar eller tar bort exakt en favorittyp', async () => {
    const read = query({ error: { code: '42P01' } });
    const insert = query({ error: null });
    const remove = query({ error: null });
    from.mockReturnValueOnce(read).mockReturnValueOnce(insert).mockReturnValueOnce(remove);
    expect(await getFoodFavorites('user')).toBeNull();
    expect(read.eq).toHaveBeenCalledWith('user_id', 'user');
    const target = { column: 'saved_meal_id', id: 'meal' } as const;
    await writeFoodFavorite('user', target, true);
    expect(insert.insert).toHaveBeenCalledWith({ user_id: 'user', saved_meal_id: 'meal' });
    await writeFoodFavorite('user', target, false);
    expect(remove.eq.mock.calls).toEqual([['user_id', 'user'], ['saved_meal_id', 'meal']]);
  });

  it('loggar den senaste receptmängden på valt datum och måltid och ångrar nya id:n', async () => {
    const insert = query({ data: [{ id: 'new' }] });
    const remove = query({});
    from.mockReturnValueOnce(insert).mockReturnValueOnce(remove);
    const ids = await addQuickFood('user', { column: 'recipe_id', id: 'recipe' }, context, undefined, null, entry);
    expect(insert.insert).toHaveBeenCalledWith([expect.objectContaining({
      recipe_id: 'recipe', quantity: 2, unit: 'portioner', points: 7.4, logged_at: context.date, meal_type: 'lunch',
    })]);
    expect(insert.insert.mock.calls[0][0][0]).not.toHaveProperty('id');
    await deleteFoodLogRows('user', ids);
    expect(remove.eq).toHaveBeenCalledWith('user_id', 'user');
    expect(remove.in).toHaveBeenCalledWith('id', ['new']);
  });
});

describe('kopiering av matlogg', () => {
  const previous = { source_log_id: 'old', xmin: '500' };
  const copied = { source_log_id: 'source', xmin: '501' };
  const readRequests = (rows: object[]) => query({ data: rows, count: rows.length });

  it('anropar RPC:n och väljer bara rader ur den bekräftade kopieringstransaktionen', async () => {
    const before = readRequests([previous]);
    const after = readRequests([previous, copied]);
    const target = query({ data: [{ id: 'copied' }] });
    from.mockReturnValueOnce(before).mockReturnValueOnce(after).mockReturnValueOnce(target);
    rpc.mockResolvedValue({ data: 1 });
    expect(await copyFoodLog('user', '2026-12-15', context.date, 'lunch'))
      .toEqual({ count: 1, ids: ['copied'] });
    expect(rpc).toHaveBeenCalledWith('copy_food_log', { p_from: '2026-12-15', p_to: context.date, p_meal: 'lunch' });
    expect(target.eq.mock.calls).toEqual([
      ['user_id', 'user'], ['logged_at', context.date], ['xmin', '501'], ['meal_type', 'lunch'],
    ]);
  });

  it('väljer inga rader vid en parallell kopiering till samma datum', async () => {
    from.mockReturnValueOnce(readRequests([]))
      .mockReturnValueOnce(readRequests([copied, { source_log_id: 'other', xmin: '502' }]));
    rpc.mockResolvedValue({ data: 1 });
    expect(await copyFoodLog('user', '2026-12-15', context.date)).toEqual({ count: 1, ids: [] });
    expect(from).toHaveBeenCalledTimes(2);
  });

  it('visar kopieringsantalet om transaktionen inte kan läsas och döljer saknad funktion', async () => {
    from.mockReturnValue(query({ error: { code: '42501' } }));
    rpc.mockResolvedValueOnce({ data: 2 }).mockResolvedValueOnce({ error: { code: 'PGRST202' } });
    expect(await copyFoodLog('user', '2026-12-15', context.date)).toEqual({ count: 2, ids: [] });
    expect(await copyFoodLog('user', '2026-12-15', context.date)).toBeNull();
  });
});

describe('mängd och näring', () => {
  const nutrition = {
    kcal: 140, protein_g: null, carbohydrate_g: 20, sugar_g: 0, fat_g: 5,
    saturated_fat_g: 0, fiber_g: null, sodium_mg: 0, per_amount: 100, unit: 'g',
  };

  it('skalar en kvarts portion och skiljer noll från okänd energi', () => {
    const weight = portionGrams({ serving_size_g: 80 }) * 0.25;
    expect(foodLogAmounts(nutrition, weight)).toMatchObject({ kcal: 28, protein_g: null });
    expect(foodLogPoints(nutrition, weight, false, 8.5)).toBe(1.7);
    expect(nutrientLabel(null, 'g')).toBe('–');
    expect(nutrientLabel(0, 'g')).toBe('0 g');
    expect(foodLogPoints({ ...nutrition, kcal: null }, weight, true, 0)).toBeNull();
  });

  it('skalar äldre receptrader efter mängd och gramrader efter vikt, med delpoäng', () => {
    const recipe = scaleLogEntry(entry, 0.5, 'portioner', 100);
    expect(recipe).toMatchObject({ weight_g: null, kcal: 100, points: 1.85 });
    const food = scaleLogEntry({ ...entry, recipe_id: null, quantity: 2, weight_g: 160 }, 1.5, 'serving', 80);
    expect(food).toMatchObject({ weight_g: 120, kcal: 300 });
    expect(food.points).toBeCloseTo(5.55);
    expect(formatPoints(food.points)).toBe('5.6');
  });
});
