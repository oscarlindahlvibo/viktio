import type { SessionPayload, TrainingClock } from '@/lib/training';
import { createWorkout, newSet, nextSet, workoutReducer, type SessionExercise, type Workout } from './session';

interface LegacyDraft {
  id: string;
  startedAt: string;
  exercises: (Omit<SessionExercise, 'sets'> & { sets: { reps: string; weight: string; done: boolean }[] })[];
  clock: TrainingClock;
  paused: boolean;
  rest: { endsAt: number; total: number } | null;
  payload?: SessionPayload;
}

export function restoreWorkout(saved: Workout | LegacyDraft, at: number): Workout | null {
  if (!saved?.id || !Array.isArray(saved.exercises)) return null;
  if ('version' in saved) return saved.version === 3 ? workoutReducer(saved, { type: 'restore', at }) : null;
  if (!saved.clock || !Number.isFinite(Date.parse(saved.startedAt))) return null;

  const state = createWorkout(saved.id, saved.exercises.map((exercise) => ({
    ...exercise,
    sets: exercise.sets.map((row) => {
      const weight = Number(row.weight.replace(',', '.'));
      const count = Number(row.reps);
      const validCount = Number.isInteger(count) && count > 0;
      return {
        ...newSet(exercise.target, row.weight.trim() && Number.isFinite(weight) && weight >= 0 ? weight : null),
        ...(validCount ? { count } : {}),
        status: row.done && validCount ? 'done' : 'pending',
      };
    }),
  })), saved.clock.checkpoint);
  const next = nextSet(state);
  const rest = saved.rest && next && saved.rest.endsAt > state.checkpoint
    ? { from: null, leftMs: saved.rest.endsAt - state.checkpoint, totalMs: saved.rest.total * 1000 }
    : null;
  return workoutReducer({
    ...state, startedAt: Date.parse(saved.startedAt), activeMs: saved.clock.activeMs, pausedMs: saved.clock.pausedMs,
    paused: saved.paused, rest, position: next ?? state.position, payload: saved.payload,
    phase: saved.payload ? 'finished' : rest ? 'rest' : 'ready',
    finishedAt: saved.payload ? Date.parse(saved.payload.finished_at) : null,
  }, { type: 'restore', at });
}

export function readWorkout(key: string) {
  try {
    return restoreWorkout(JSON.parse(localStorage.getItem(key) ?? 'null'), Date.now());
  } catch {
    return null;
  }
}

export function persistWorkout(key: string, state: Workout | null) {
  try {
    if (state) localStorage.setItem(key, JSON.stringify(state));
    else localStorage.removeItem(key);
  } catch {
    // Training remains available when device storage is unavailable.
  }
}
