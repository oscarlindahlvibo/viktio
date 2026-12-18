import { describe, expect, it } from 'vitest';
import type { SessionPayload } from '@/lib/training';
import { restoreWorkout } from './draft';
import { repTempo, workoutCues, type CounterSettings } from './coach';
import { createWorkout, currentSet, newSet, timingLog, workoutReducer, type SessionExercise, type WorkoutAction } from './session';

const squat: SessionExercise = {
  slug: 'knaboj', name: 'Knäböj', category: 'strength', target: '10–15', timed: false, restSec: 60,
  sets: [newSet('10–15'), newSet('10–15'), newSet('10–15')],
};
const plank: SessionExercise = {
  ...squat, slug: 'plankan', name: 'Plankan', category: 'core', target: '20', timed: true, sets: [newSet('20')],
};
const counter: CounterSettings = { enabled: true, tempo: 'normal', lastThree: false, restSec: null };
const initial = () => createWorkout('draft', [squat, plank], 0);
const run = (...actions: WorkoutAction[]) => actions.reduce(workoutReducer, initial());

describe('workoutReducer', () => {
  it('uses the chosen rest between sets instead of the program value', () => {
    const state = run(
      { type: 'start', at: 1000 }, { type: 'set-rest', seconds: 30, at: 1500 },
      { type: 'start-set', at: 3000 }, { type: 'complete', at: 8000 },
    );
    expect(state.rest).toMatchObject({ totalMs: 30000, leftMs: 30000 });
    expect(workoutReducer(state, { type: 'tick', at: 38000 }).phase).toBe('ready');
    const program = run({ type: 'start', at: 1000 }, { type: 'set-rest', seconds: null, at: 1500 },
      { type: 'start-set', at: 3000 }, { type: 'complete', at: 8000 });
    expect(program.rest?.totalMs).toBe(60000);
  });

  it('starts on demand and records each completed set and rest', () => {
    const state = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', at: 3000 },
      { type: 'complete', at: 8000 },
      { type: 'tick', at: 70000 },
    );
    expect(state.phase).toBe('ready');
    expect(state.position).toEqual({ exercise: 0, set: 1 });
    expect(timingLog(state)).toMatchObject({
      total_ms: 69000, active_ms: 5000, rest_ms: 60000, paused_ms: 4000,
      sets: [{ exercise_index: 0, set_number: 1, started_at: new Date(3000).toISOString(),
        finished_at: new Date(8000).toISOString(), active_ms: 5000, rest_ms: 60000 }],
    });
  });

  it('extends and skips rest, skips a set and allows returning to it', () => {
    const state = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', at: 2000 },
      { type: 'complete', at: 3000 },
      { type: 'extend-rest', at: 13000, seconds: 15 },
    );
    expect(state.rest).toMatchObject({ leftMs: 65000, totalMs: 75000 });
    const ready = workoutReducer(state, { type: 'skip-rest', at: 18000 });
    expect(ready.restMs).toBe(15000);
    expect(ready.rest).toBeNull();
    const skipped = workoutReducer(ready, { type: 'skip', at: 19000 });
    expect(skipped.position).toEqual({ exercise: 0, set: 2 });
    expect(skipped.exercises[0].sets[1].status).toBe('skipped');
    const chosen = workoutReducer(skipped, { type: 'select', position: { exercise: 0, set: 1 }, at: 20000 });
    expect(currentSet(chosen).status).toBe('pending');
  });

  it('lets the user undo a completed set and do it again', () => {
    const ready = run(
      { type: 'start', at: 1000 }, { type: 'start-set', at: 2000 }, { type: 'complete', at: 3000 },
      { type: 'skip-rest', at: 5000 }, { type: 'select', position: { exercise: 0, set: 0 }, at: 6000 },
    );
    const undone = workoutReducer(ready, { type: 'undo', at: 7000 });
    expect(currentSet(undone)).toEqual(newSet('10'));
    expect(timingLog(undone)).toMatchObject({ active_ms: 1000, rest_ms: 2000, sets: [] });
  });

  it('freezes rest during manual pause and resumes its remaining duration', () => {
    const paused = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', at: 1000 },
      { type: 'complete', at: 3000 },
      { type: 'pause', at: 13000 },
      { type: 'tick', at: 93000 },
    );
    expect(paused.rest?.leftMs).toBe(50000);
    expect(paused.pausedMs).toBe(80000);
    const resumed = workoutReducer(paused, { type: 'resume', at: 94000 });
    expect(workoutReducer(resumed, { type: 'tick', at: 144000 })).toMatchObject({ rest: null, restMs: 60000, pausedMs: 81000 });
  });

  it('restores a running set without counting repeats while away', () => {
    const running = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', intervalMs: 3000, at: 2000 },
      { type: 'tick', at: 8000 },
    );
    const restored = restoreWorkout(JSON.parse(JSON.stringify(running)), 88000)!;
    expect(restored).toMatchObject({ paused: true, phase: 'active', activeMs: 6000, pausedMs: 81000 });
    const resumed = workoutReducer(restored, { type: 'resume', at: 89000 });
    const completed = workoutReducer(resumed, { type: 'tick', at: 114000 });
    expect(completed.exercises[0].sets[0]).toMatchObject({ status: 'done', activeMs: 30000, endedAt: 113000, restMs: 1000 });
  });

  it('restores expired rest and avoids logging the next set as active', () => {
    const resting = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', at: 2000 },
      { type: 'complete', at: 4000 },
    );
    const restored = restoreWorkout(JSON.parse(JSON.stringify(resting)), 90000);
    expect(restored).toMatchObject({ phase: 'ready', paused: false, activeMs: 2000, restMs: 60000, pausedMs: 27000 });
  });

  it('stops the tempo early, freezes the time and lets the user correct the count', () => {
    const stopped = run(
      { type: 'start', at: 1000 },
      { type: 'start-set', intervalMs: 3000, at: 2000 },
      { type: 'stop-counter', at: 9700 },
    );
    expect(stopped.phase).toBe('review');
    expect(currentSet(stopped)).toMatchObject({ count: 2, endedAt: 9700, activeMs: 7700 });
    const corrected = workoutReducer(stopped, { type: 'edit', position: stopped.position, count: 3, at: 11000 });
    const completed = workoutReducer(corrected, { type: 'complete', at: 16000 });
    expect(completed.exercises[0].sets[0]).toMatchObject({ status: 'done', count: 3, endedAt: 9700, activeMs: 7700 });
  });

  it('requires a completed set, freezes the clock on finish and preserves an existing save payload', () => {
    expect(run({ type: 'finish', at: 1000 }).phase).toBe('setup');
    const finished = run(
      { type: 'start', at: 1000 }, { type: 'start-set', at: 2000 },
      { type: 'complete', at: 8000 }, { type: 'finish', at: 18000 },
    );
    expect(finished).toMatchObject({ phase: 'finished', finishedAt: 18000, restMs: 10000 });
    expect(workoutReducer(finished, { type: 'tick', at: 99999 })).toBe(finished);
    const payload: SessionPayload = {
      id: finished.id, name: 'Eget pass', program_key: null, program_day: null, next_program_day: null,
      started_at: new Date(1000).toISOString(), finished_at: new Date(18000).toISOString(), logged_at: '1970-01-01',
      active_seconds: 6, paused_seconds: 11, estimated_kcal: 4, bonus_points: 0, completed_as_planned: false,
      timing_log: timingLog(finished),
      sets: [{ exercise_slug: 'knaboj', exercise_name: 'Knäböj', set_number: 1, reps: 10, duration_sec: null, weight_kg: null }],
    };
    const queued = workoutReducer(finished, { type: 'queue-save', payload, at: 19000 });
    expect(restoreWorkout(JSON.parse(JSON.stringify(queued)), 99000)).toEqual(queued);
    expect(workoutReducer(queued, { type: 'queue-save', payload: { ...payload, estimated_kcal: 0 }, at: 100000 })).toBe(queued);
    const fromLegacy = restoreWorkout({
      id: 'legacy', startedAt: new Date(1000).toISOString(), clock: { activeMs: 18000, pausedMs: 3000, checkpoint: 22000 },
      exercises: [{ ...squat, sets: [{ reps: '12', weight: '12,5', done: true }, { reps: '', weight: '', done: false }] }],
      paused: true, rest: null,
    }, 42000)!;
    expect(fromLegacy).toMatchObject({ activeMs: 18000, paused: true, position: { exercise: 0, set: 1 } });
    expect(timingLog(fromLegacy).sets[0]).toMatchObject({ started_at: null, finished_at: null, active_ms: null, rest_ms: null });
    expect(fromLegacy.exercises[0].sets[0]).toMatchObject({ count: 12, weight: 12.5 });
  });

  it('can end a starter workout for pain before logging any set', () => {
    const stopped = run({ type: 'start', at: 1000 }, { type: 'start-set', at: 2000 }, { type: 'finish', pain: true, at: 4000 });
    expect(stopped).toMatchObject({ phase: 'finished', activeMs: 2000, stoppedForPain: true });
    expect(timingLog(stopped).sets).toEqual([]);
  });
});

describe('workout coach', () => {
  it('announces the first exercise and rest milestones once', () => {
    const action = { type: 'start', at: 1000 } as const;
    expect(workoutCues(initial(), run(action), action, counter).phrases).toEqual([
      'Knäböj. Tre set om tio. Börja när du är redo.',
    ]);
    const active = run(action, { type: 'start-set', at: 2000 });
    const complete = { type: 'complete', at: 7000 } as const;
    const rest = workoutReducer(active, complete);
    expect(workoutCues(active, rest, complete, counter)).toMatchObject({ phrases: ['Vila sextio sekunder.'], vibrate: true });
    const ten = { type: 'tick', at: 57000 } as const;
    const three = { type: 'tick', at: 64000 } as const;
    const end = { type: 'tick', at: 67000 } as const;
    const tenState = workoutReducer(rest, ten);
    const threeState = workoutReducer(tenState, three);
    expect(workoutCues(rest, tenState, ten, counter).phrases).toEqual(['Tio sekunder kvar.']);
    expect(workoutCues(tenState, threeState, three, counter).phrases).toEqual(['Tre, två, ett.']);
    expect(workoutCues(threeState, workoutReducer(threeState, end), end, counter))
      .toMatchObject({ phrases: ['Nästa: knäböj, set två av tre, tio reps.'], vibrate: true });
  });

  it('counts only the last three when selected and closes at the target', () => {
    expect(repTempo('strength', 'normal')).toEqual({ downMs: 2000, intervalMs: 3000 });
    expect(repTempo('hiit', 'normal').intervalMs).toBe(2000);
    expect(repTempo('strength', 'slow').intervalMs).toBeGreaterThan(3000);
    expect(repTempo('strength', 'fast').intervalMs).toBeLessThan(3000);
    let state = run({ type: 'start', at: 1000 }, { type: 'start-set', intervalMs: 3000, at: 2000 });
    const phrases = [];
    for (let rep = 1; rep <= 10; rep += 1) {
      const action = { type: 'tick', at: 2000 + rep * 3000 } as const;
      const after = workoutReducer(state, action);
      phrases.push(...workoutCues(state, after, action, { ...counter, lastThree: true }).phrases);
      state = after;
    }
    expect(phrases).toEqual(['åtta.', 'nio.', 'tio.', 'Vila sextio sekunder.']);
    expect(state.phase).toBe('rest');
  });

  it('announces both halfway and ten seconds when they coincide in a timed set', () => {
    const state = run(
      { type: 'start', at: 1000 },
      { type: 'select', position: { exercise: 1, set: 0 }, at: 2000 },
      { type: 'start-set', intervalMs: 1000, at: 3000 },
    );
    const action = { type: 'tick', at: 13000 } as const;
    expect(workoutCues(state, workoutReducer(state, action), action, counter).phrases).toEqual([
      'Halva tiden har gått.', 'Tio sekunder kvar.',
    ]);
  });
});
