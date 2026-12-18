import type { SessionPayload, WorkoutTimingLog } from '@/lib/training';

export interface SetRow {
  count: number;
  weight: number | null;
  status: 'pending' | 'done' | 'skipped';
  startedAt: number | null;
  endedAt: number | null;
  activeMs: number;
  restMs: number;
}

export interface SessionExercise {
  slug: string;
  name: string;
  category: string;
  target: string;
  timed: boolean;
  restSec: number;
  previous?: string | null;
  instruction?: string;
  sets: SetRow[];
}

export type Position = { exercise: number; set: number };
type Phase = 'setup' | 'ready' | 'active' | 'review' | 'rest' | 'finished';

export interface Workout {
  version: 3;
  id: string;
  exercises: SessionExercise[];
  position: Position;
  phase: Phase;
  paused: boolean;
  stoppedForPain: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  checkpoint: number;
  activeMs: number;
  restMs: number;
  pausedMs: number;
  rest: { from: Position | null; leftMs: number; totalMs: number } | null;
  /** The person's own rest between sets. Missing or null follows each exercise's program value. */
  restSec?: number | null;
  run: { intervalMs: number; downMs?: number } | null;
  payload?: SessionPayload;
}

export type WorkoutAction = { at: number } & (
  | { type: 'start' | 'tick' | 'restore' | 'pause' | 'resume' | 'stop-counter' | 'complete' | 'undo' | 'skip' | 'skip-rest' }
  | { type: 'start-set'; intervalMs?: number; downMs?: number }
  | { type: 'extend-rest'; seconds: number }
  | { type: 'set-rest'; seconds: number | null }
  | { type: 'select'; position: Position }
  | { type: 'edit'; position: Position; count?: number; weight?: number | null }
  | { type: 'add-exercise'; exercise: SessionExercise }
  | { type: 'add-set'; exercise: number }
  | { type: 'finish'; pain?: boolean }
  | { type: 'queue-save'; payload: SessionPayload }
);

export function newSet(target: string, weight: number | null = null): SetRow {
  return {
    count: Number(target.match(/\d+/)?.[0] ?? 1), weight, status: 'pending',
    startedAt: null, endedAt: null, activeMs: 0, restMs: 0,
  };
}

export function createWorkout(id: string, exercises: SessionExercise[], at: number): Workout {
  return {
    version: 3, id, exercises, position: { exercise: 0, set: 0 }, phase: 'setup',
    startedAt: null, finishedAt: null, checkpoint: at, paused: false, stoppedForPain: false,
    activeMs: 0, restMs: 0, pausedMs: 0, rest: null, run: null,
  };
}

export function currentSet(state: Workout) {
  return state.exercises[state.position.exercise]?.sets[state.position.set];
}

export function nextSet(state: Workout): Position | undefined {
  const positions = state.exercises.flatMap((exercise, ei) => exercise.sets.flatMap((set, si) =>
    set.status === 'pending' ? [{ exercise: ei, set: si }] : []));
  return positions.find(({ exercise, set }) =>
    exercise > state.position.exercise || (exercise === state.position.exercise && set > state.position.set)) ?? positions[0];
}

function updateSet(state: Workout, { exercise, set }: Position, update: (row: SetRow) => SetRow): Workout {
  return {
    ...state,
    exercises: state.exercises.map((item, ei) => ei !== exercise ? item : {
      ...item, sets: item.sets.map((row, si) => si === set ? update(row) : row),
    }),
  };
}

function endRest(state: Workout): Workout {
  return { ...state, rest: null, phase: 'ready' };
}

function completeSet(state: Workout, at: number): Workout {
  const work = updateSet(state, state.position, (row) => ({
    ...row, endedAt: row.endedAt ?? at, status: 'done',
  }));
  const next = nextSet(work);
  const restMs = (state.restSec ?? state.exercises[state.position.exercise].restSec) * 1000;
  if (!next || restMs <= 0) {
    return { ...work, position: next ?? state.position, run: null, phase: 'ready' };
  }
  return {
    ...work, run: null, phase: 'rest', position: next,
    rest: { from: state.position, leftMs: restMs, totalMs: restMs },
  };
}

function advance(state: Workout, now: number): Workout {
  const at = Math.max(now, state.checkpoint);
  const elapsed = at - state.checkpoint;
  if (!elapsed || state.startedAt === null) return state;
  if (state.paused || state.phase === 'ready' || state.phase === 'review') {
    return { ...state, checkpoint: at, pausedMs: state.pausedMs + elapsed };
  }

  if (state.rest) {
    const restMs = Math.min(elapsed, state.rest.leftMs);
    const rest = { ...state.rest, leftMs: state.rest.leftMs - restMs };
    const work = {
      ...state, checkpoint: at, rest, restMs: state.restMs + restMs,
      pausedMs: state.pausedMs + elapsed - restMs,
    };
    const logged = rest.from ? updateSet(work, rest.from, (row) => ({ ...row, restMs: row.restMs + restMs })) : work;
    return rest.leftMs ? logged : endRest(logged);
  }

  if (state.phase !== 'active') return state;
  const row = currentSet(state);
  const remaining = state.run ? row.count * state.run.intervalMs - row.activeMs : Infinity;
  const activeMs = Math.min(elapsed, remaining);
  const work = updateSet({
    ...state, checkpoint: state.checkpoint + activeMs, activeMs: state.activeMs + activeMs,
  }, state.position, (set) => ({ ...set, activeMs: set.activeMs + activeMs }));

  return activeMs === remaining ? advance(completeSet(work, work.checkpoint), at) : work;
}

const limitCount = (value: number) => Math.min(2147483647, Math.max(1, Math.round(value)));
const canChoose = (state: Workout) => state.phase === 'ready' || state.phase === 'setup';

export function workoutReducer(state: Workout, action: WorkoutAction): Workout {
  if (state.phase === 'finished') {
    return action.type === 'queue-save' && !state.payload ? { ...state, payload: action.payload } : state;
  }

  // An interrupted active set resumes at the last checkpoint. A running rest can expire while away.
  const interrupted = action.type === 'restore' && state.phase === 'active';
  const work = advance(interrupted ? { ...state, paused: true } : state, action.at);
  const at = Math.max(action.at, work.checkpoint);
  const row = currentSet(work);

  switch (action.type) {
    case 'restore':
    case 'tick':
      return work;
    case 'start':
      return work.phase === 'setup' && row
        ? { ...work, phase: 'ready', startedAt: at, checkpoint: at }
        : work;
    case 'pause':
      return work.phase === 'setup' ? work : { ...work, paused: true };
    case 'resume':
      return { ...work, paused: false };
    case 'start-set':
      if (work.paused || work.phase !== 'ready' || row.status !== 'pending') return work;
      return updateSet({
        ...work, phase: 'active', run: action.intervalMs ? { intervalMs: action.intervalMs, downMs: action.downMs } : null,
      }, work.position, (set) => ({ ...set, startedAt: at, endedAt: null, activeMs: 0 }));
    case 'stop-counter': {
      if (work.phase !== 'active' || work.paused || !work.run) return work;
      const count = Math.floor(row.activeMs / work.run.intervalMs);
      return updateSet({ ...work, phase: 'review', run: null }, work.position, (set) => ({
        ...set, count, endedAt: at,
      }));
    }
    case 'complete':
      return !work.paused && row?.count > 0 && (work.phase === 'active' || work.phase === 'review') ? completeSet(work, at) : work;
    case 'undo':
      return work.phase === 'ready' && !work.paused && row?.status === 'done'
        ? updateSet(work, work.position, (set) => newSet(String(set.count), set.weight))
        : work;
    case 'skip': {
      if (work.paused || !row || row.status !== 'pending' || work.phase === 'rest' || work.phase === 'setup') return work;
      const skipped = updateSet({ ...work, run: null, phase: 'ready' }, work.position, (set) => ({
        ...set, status: 'skipped', endedAt: set.startedAt === null ? null : set.endedAt ?? at,
      }));
      return { ...skipped, position: nextSet(skipped) ?? skipped.position };
    }
    case 'set-rest':
      return (work.restSec ?? null) === action.seconds ? work : { ...work, restSec: action.seconds };
    case 'skip-rest':
      return work.rest && !work.paused ? endRest(work) : work;
    case 'extend-rest':
      return work.rest && !work.paused ? {
        ...work, rest: {
          ...work.rest, leftMs: work.rest.leftMs + action.seconds * 1000,
          totalMs: work.rest.totalMs + action.seconds * 1000,
        },
      } : work;
    case 'select': {
      const selected = work.exercises[action.position.exercise]?.sets[action.position.set];
      if (!canChoose(work) || !selected) return work;
      const moved = { ...work, position: action.position };
      return selected.status === 'skipped'
        ? updateSet(moved, action.position, (set) => newSet(String(set.count), set.weight))
        : moved;
    }
    case 'edit':
      if (work.paused || work.phase === 'rest' || (work.phase === 'active' && work.run)) return work;
      return updateSet(work, action.position, (set) => ({
        ...set,
        count: action.count != null && Number.isFinite(action.count) ? limitCount(action.count) : set.count,
        weight: action.weight === undefined ? set.weight : action.weight === null || !Number.isFinite(action.weight)
          ? null : Math.max(0, action.weight),
      }));
    case 'add-exercise':
      return canChoose(work) ? {
        ...work, exercises: [...work.exercises, action.exercise], position: { exercise: work.exercises.length, set: 0 },
      } : work;
    case 'add-set': {
      const exercise = work.exercises[action.exercise];
      if (!canChoose(work) || !exercise) return work;
      return {
        ...work,
        exercises: work.exercises.map((item, index) => index !== action.exercise ? item : {
          ...item, sets: [...item.sets, newSet(item.target, item.sets[item.sets.length - 1]?.weight)],
        }),
        position: { exercise: action.exercise, set: exercise.sets.length },
      };
    }
    case 'finish':
      if (!action.pain && !work.exercises.some((exercise) => exercise.sets.some((set) => set.status === 'done'))) return work;
      return {
        ...work, phase: 'finished', rest: null, run: null, finishedAt: at, stoppedForPain: !!action.pain,
      };
    case 'queue-save':
      return work;
  }
}

export function timingLog(state: Workout): WorkoutTimingLog {
  return {
    version: 1,
    total_ms: state.activeMs + state.restMs + state.pausedMs,
    active_ms: state.activeMs,
    rest_ms: state.restMs,
    paused_ms: state.pausedMs,
    sets: state.exercises.flatMap((exercise, ei) => exercise.sets.flatMap((row, si) => row.status !== 'done' ? [] : [{
      exercise_index: ei, exercise_slug: exercise.slug, set_number: si + 1,
      started_at: row.startedAt === null ? null : new Date(row.startedAt).toISOString(),
      finished_at: row.endedAt === null ? null : new Date(row.endedAt).toISOString(),
      active_ms: row.startedAt === null ? null : row.activeMs,
      rest_ms: row.startedAt === null && !row.restMs ? null : row.restMs,
    }])),
  };
}
