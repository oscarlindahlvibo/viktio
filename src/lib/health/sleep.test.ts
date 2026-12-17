import { expect, it, vi } from 'vitest';
import { readSleepForWeek } from './sleep';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from } }));

it('läser bara sparad sömn under kontots sju lokala kalenderdagar', async () => {
  const request = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [{ date: '2026-03-29', sleep_hours: 7.5 }], error: null }),
  };
  from.mockReturnValue(request);
  expect(await readSleepForWeek('ägare', '2026-03-23')).toEqual([{ date: '2026-03-29', sleepHours: 7.5 }]);
  expect(from).toHaveBeenCalledWith('daily_checkins');
  expect(request.eq).toHaveBeenCalledWith('user_id', 'ägare');
  expect(request.gte).toHaveBeenCalledWith('date', '2026-03-23');
  expect(request.lt).toHaveBeenCalledWith('date', '2026-03-30');
  expect(request.not).toHaveBeenCalledWith('sleep_hours', 'is', null);
});
