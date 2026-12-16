import { describe, expect, it } from 'vitest';
import { changeStarterWeek, deferStarterSession, starterWalkMinutes, starterWeek, STARTER_WEEKS } from '../starter-program';

const at = '2026-12-16T12:00:00Z';
const day = '2026-12-16';
const first = { next_day: 0, started_at: at, starter_deferred_until: null, starter_deferred_day: null };

describe('Kom igång', () => {
  it('starts with two five-minute walks and offers a shorter version at every level', () => {
    expect(STARTER_WEEKS[0].required).toEqual(['walk', 'strength', 'walk']);
    expect(STARTER_WEEKS.map((week) => starterWalkMinutes(week, false)))
      .toEqual([[5, 5], [5, 8], [8, 10], [10, 15]]);
    expect(STARTER_WEEKS.map((week) => starterWalkMinutes(week, true)))
      .toEqual([[2, 3], [2, 3], [2, 3], [2, 3]]);
  });

  it('repeats a chosen level with a new token to prevent an old session advancing it', () => {
    const third = { ...first, next_day: 23, starter_deferred_until: '2026-12-17', starter_deferred_day: 23 };
    const repeated = changeStarterWeek(third, day, false, at)!;
    expect(repeated.next_day).toBe(120);
    expect(starterWeek(repeated, day)).toMatchObject({ week: 2, slot: 0, deferredUntil: null, canStart: true });
    expect(changeStarterWeek(repeated, day, false, at)?.next_day).toBe(220);
  });

  it('keeps the level and slot when moving the session and opens it on the chosen date', () => {
    expect(deferStarterSession(first, day, day)).toBeNull();
    const deferred = { ...first, ...deferStarterSession(first, day, '2026-12-19')! };
    expect(starterWeek(deferred, day)).toMatchObject({ week: 0, slot: 0, canStart: false });
    expect(starterWeek(deferred, '2026-12-19')?.canStart).toBe(true);
    expect(starterWeek({ ...deferred, next_day: 1 }, day)?.deferredUntil).toBeNull();
  });

  it('needs the planned sessions and an explicit choice to progress within seven days', () => {
    expect(changeStarterWeek({ ...first, next_day: 2 }, '2026-12-17', true, at)).toBeNull();
    const complete = { ...first, next_day: 3 };
    expect(changeStarterWeek(complete, '2026-12-22', true, at)?.next_day).toBe(110);
    for (const plan of [first, complete]) {
      expect(starterWeek(plan, '2026-12-23')).toMatchObject({ expired: true, canAdvance: false, week: 0 });
      expect(changeStarterWeek(plan, '2026-12-23', true, at)).toBeNull();
    }
    expect(starterWeek({ ...first, next_day: 34 }, day)).toMatchObject({ requiredDone: true, canAdvance: false });
  });
});
