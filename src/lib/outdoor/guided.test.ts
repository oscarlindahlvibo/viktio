import { describe, expect, it } from 'vitest';
import { findWorkout, guidedCues, guidedRecord, guidedState, intervalSteps, nextPlanSession, PLANS, totalSeconds, WORKOUTS } from './guided';

describe('guidade pass', () => {
  it('expands intervals without a rest before the cool-down', () => {
    const steps = intervalSteps({ warmup: 60, reps: 2, work: 30, rest: 20, cooldown: 60 });
    expect(steps.map((s) => `${s.kind}:${s.seconds}`)).toEqual(['warmup:60', 'run:30', 'walk:20', 'run:30', 'cooldown:60']);
  });

  it('finds the current step and the time left', () => {
    const workout = { steps: intervalSteps({ warmup: 60, reps: 2, work: 30, rest: 20, cooldown: 60 }) };
    expect(guidedState(workout, 0)).toMatchObject({ index: 0, remaining: 60, done: false });
    expect(guidedState(workout, 75.2)).toMatchObject({ index: 1, remaining: 15 });
    expect(guidedState(workout, totalSeconds(workout))).toMatchObject({ done: true, step: null });
  });

  it('speaks each step change once, a ten second warning and the end', () => {
    const workout = { activity: 'run' as const, steps: intervalSteps({ warmup: 120, reps: 2, work: 60, rest: 90, cooldown: 60 }) };
    expect(guidedCues(workout, 0, 1)[0]).toBe('Uppvärmning. Gå raskt i 2 minuter.');
    expect(guidedCues(workout, 100, 101)).toEqual([]);
    expect(guidedCues(workout, 109, 110)).toEqual(['Tio sekunder kvar. Sedan spring.']);
    expect(guidedCues(workout, 119, 121)).toEqual(['Spring i en minut.']);
    expect(guidedCues(workout, 179, 181)).toEqual(['Gå i en minut och 30 sekunder.']);
    expect(guidedCues(workout, 194, 196)).toEqual(['Du är halvvägs.']);
    expect(guidedCues(workout, 389, 391)).toEqual(['Det guidade passet är klart. Fint jobbat. Avsluta när du vill.']);
    expect(guidedCues(workout, 400, 401)).toEqual([]);
  });

  it('gives every plan session a unique ID that can be looked up', () => {
    const ids = PLANS.flatMap((p) => p.weeks.flat().map((s) => s.id)).concat(WORKOUTS.map((w) => w.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(findWorkout(id)?.id).toBe(id);
    for (const workout of [...PLANS.flatMap((p) => p.weeks.flat()), ...WORKOUTS]) {
      expect(workout.steps.every((s) => s.seconds > 0)).toBe(true);
      expect(totalSeconds(workout)).toBeLessThan(75 * 60);
    }
  });

  it('follows the plan in order and records completion', () => {
    const first = PLANS[0].weeks[0][0];
    expect(nextPlanSession('kom-igang', new Set())?.next?.id).toBe(first.id);
    expect(nextPlanSession('kom-igang', new Set([first.id]))).toMatchObject({ done: 1, total: 24, next: { week: 1, session: 2 } });
    expect(guidedRecord(first, totalSeconds(first) - 10)).toMatchObject({ plan_id: 'kom-igang', week: 1, session: 1, completed: true });
    expect(guidedRecord(first, 300).completed).toBe(false);
  });
});
