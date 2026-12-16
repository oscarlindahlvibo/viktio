import { formatPoints } from '../points';
import { shiftLocalDate } from '../dates';
import { describe, expect, it } from 'vitest';
import { createLogWriteId, formatDiaryDate, formatLogContext, readLogContext, readLogDate, recipeLogAmounts, withLogContext } from '../log-context';

describe('loggkontext', () => {
  const localMorning = new Date(2026, 11, 16, 0, 15);

  it('behåller lokalt kalenderdatum nära midnatt', () => {
    expect(readLogContext(new URLSearchParams(), localMorning)).toEqual({
      date: '2026-12-16',
      meal: 'breakfast',
    });
  });

  it('läser datum och måltid och behåller övriga parametrar i nästa länk', () => {
    const context = readLogContext(new URLSearchParams('date=2026-12-14&meal=lunch'), localMorning);
    expect(withLogContext('/app/mat/skanna?manual=1&name=bl%C3%A5b%C3%A4r&meal=dinner#vara', context))
      .toBe('/app/mat/skanna?manual=1&name=bl%C3%A5b%C3%A4r&meal=lunch&date=2026-12-14#vara');
    expect(context).toEqual({ date: '2026-12-14', meal: 'lunch' });
    expect(formatLogContext(context)).toBe('Mån 14 dec · Lunch');
  });

  it.each(['2026-02-29', '2026-02-30', '2026-12-00', '2026-13-01', '2026-2-1', '0000-01-01'])(
    'underkänner ogiltigt kalenderdatum %s',
    (date) => {
      expect(readLogDate(new URLSearchParams({ date }))).toBeNull();
      expect(readLogContext(new URLSearchParams({ date, meal: 'constructor' }), localMorning))
        .toEqual({ date: '2026-12-16', meal: 'breakfast' });
    },
  );

  it('visar relativa rubriker och hanterar datum över årsskiftet', () => {
    expect(formatDiaryDate('2026-12-16', '2026-12-16')).toBe('Idag');
    expect(formatDiaryDate('2026-12-31', '2027-01-01')).toBe('Igår');
    expect(formatDiaryDate('2026-12-14', '2026-12-16')).toBe('Mån 14 dec');
    expect(shiftLocalDate('2024-03-01', -1)).toBe('2024-02-29');
    expect(shiftLocalDate('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('godtar skottdagen och väljer måltid efter lokal tid när den saknas', () => {
    const query = new URLSearchParams('date=2024-02-29');
    expect(readLogContext(query, new Date(2026, 11, 16, 13))).toEqual({ date: '2024-02-29', meal: 'lunch' });
    expect(readLogContext(query, new Date(2026, 11, 16, 14)).meal).toBe('snack');
    expect(readLogContext(query, new Date(2026, 11, 16, 18)).meal).toBe('dinner');
  });
});

describe('receptportioner i dagboken', () => {
  const recipe = {
    servings: 4,
    total_points: 29,
    kcal_per_serving: 200,
    protein_per_serving: 12.5,
    carbs_per_serving: 21,
    fat_per_serving: 6,
    fiber_per_serving: 3,
  };

  it('beräknar en portion av ett fyrportionsrecept', () => {
    expect(recipeLogAmounts(recipe, 1)).toEqual({
      quantity: 1, kcal: 200, protein_g: 12.5, carbohydrate_g: 21, fat_g: 6, fiber_g: 3, points: 7.25,
    });
  });

  it('skalar till 2,5 portioner och avrundar först vid visning', () => {
    expect(recipeLogAmounts(recipe, 2.5)).toEqual({
      quantity: 2.5, kcal: 500, protein_g: 31.25, carbohydrate_g: 52.5, fat_g: 15, fiber_g: 7.5, points: 18.125,
    });
    expect(formatPoints(recipeLogAmounts(recipe, 2.5).points)).toBe('18.1');
  });
});

it('skapar UUID v4 för skrivningar som kan behöva göras om', () => {
  const id = createLogWriteId();
  expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  expect(createLogWriteId()).not.toBe(id);
});
