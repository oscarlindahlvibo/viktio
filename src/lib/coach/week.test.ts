import { describe, expect, it } from 'vitest';
import { ifThenReminderText } from './plans';
import { reflectionWeek, summarizeReflection, type ReflectionData } from './week';

describe('veckoreflektion och planpåminnelse', () => {
  it('ger samma veckonyckel under söndagen och måndagen efter', () => {
    const expected = { start: '2026-12-28', end: '2027-01-03' };
    expect(reflectionWeek(new Date(2027, 0, 3, 0, 1))).toEqual(expected);
    expect(reflectionWeek(new Date(2027, 0, 4, 23, 59))).toEqual(expected);
  });

  it.each([5, 6, 7, 8, 9])('visar ingen ny veckoreflektion den %s januari', (day) => {
    expect(reflectionWeek(new Date(2027, 0, day))).toBeNull();
  });

  it('summerar verifierade registreringar och räknar bara aktuella rutiner', () => {
    const start = '2026-12-14';
    const end = '2026-12-20';
    const data: ReflectionData = {
      food: [{ logged_at: start }, { logged_at: start }, { logged_at: end }, { logged_at: '2026-12-21' }],
      checkins: [
        { date: start, water_ml: 750, routine_walk_done: true, routine_vegetables_done: true },
        { date: end, water_ml: 500, routine_sleep_done: true },
        { date: '2026-12-13', water_ml: 750 },
      ],
      movement: [
        { logged_at: start, duration_min: 5, source: null },
        { logged_at: start, duration_min: 10, source: 'training' },
        { logged_at: start, duration_min: 30, source: 'health_steps' },
        { logged_at: '2026-12-21', duration_min: 20, source: 'manual' },
      ],
      habits: [{ id: 'a', name: 'Skriva' }, { id: 'b', name: 'Läsa' }],
      habitLogs: [{ date: start, habit_id: 'a' }, { date: start, habit_id: 'b' }],
    };
    expect(summarizeReflection(data, {
      routine_keys: ['food', 'water', 'walk', 'sleep', 'habit:a'], routine_water_glasses: 3,
      routine_sleep_start: '22:00', routine_sleep_end: '23:00',
    }, start, end)).toEqual({ loggedDays: 2, waterMl: 1250, movementMinutes: 15, routinesDone: 6 });
  });

  it('formaterar den egna planen för påminnelsegränssnittet', () => {
    expect(ifThenReminderText({ situation: ' det är kväll ', action: ' väljer jag ett mellanmål ' }))
      .toBe('Om det är kväll, så väljer jag ett mellanmål');
  });
});
