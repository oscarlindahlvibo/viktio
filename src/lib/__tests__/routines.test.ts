import { describe, expect, it } from 'vitest';
import { routineOptions, routineStatuses, validRoutineSelection } from '../routines';

const habits = [{ id: 'my-habit', name: 'Ställ fram skorna' }];
const options = routineOptions(habits);

describe('rutiner', () => {
  it('accepts one to five distinct routines from the available options', () => {
    expect(validRoutineSelection([], options)).toBe(false);
    expect(validRoutineSelection(['unknown'], options)).toBe(false);
    expect(validRoutineSelection(['water', 'water'], options)).toBe(false);
    expect(validRoutineSelection(['habit:my-habit'], options)).toBe(true);
    expect(validRoutineSelection(options.slice(0, 5).map(({ key }) => key), options)).toBe(true);
    expect(validRoutineSelection(options.map(({ key }) => key), options)).toBe(false);
  });

  it('uses the selected personal goals, check-ins, food log and own habits for the day', () => {
    const preferences = {
      routine_keys: ['water', 'vegetables', 'sleep', 'food', 'habit:my-habit'],
      routine_water_glasses: 4,
      routine_sleep_start: '23:30:00',
      routine_sleep_end: '00:30:00',
    };
    expect(routineStatuses(preferences, habits, {}, false, {}).map(({ done }) => done))
      .toEqual([false, false, false, false, false]);
    const statuses = routineStatuses(preferences, habits, {
      water_ml: 1000, routine_vegetables_done: false, routine_sleep_done: true, routine_walk_done: true,
    }, true, { 'my-habit': true });
    expect(statuses.map(({ key, done }) => [key, done])).toEqual([
      ['water', true], ['vegetables', false], ['sleep', true], ['food', true], ['habit:my-habit', true],
    ]);
    expect(statuses.find(({ key }) => key === 'sleep')?.label).toBe('Läggdags 23:30–00:30');
    expect(routineStatuses(preferences, [], {}, false, {}).some(({ key }) => key === 'habit:my-habit')).toBe(false);
  });
});
