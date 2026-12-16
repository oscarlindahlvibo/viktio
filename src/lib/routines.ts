import type { Habit } from '@/lib/types';
import { GLASS_ML } from '@/lib/lifestyle';

export const MAX_ROUTINES = 5;

export const BUILT_IN_ROUTINES = [
  { key: 'water', label: 'Vatten' },
  { key: 'vegetables', label: 'Grönsaker till två måltider' },
  { key: 'walk', label: 'En promenad eller annan rörelse' },
  { key: 'sleep', label: 'Läggdags inom mitt sömnfönster' },
  { key: 'food', label: 'Logga maten' },
] as const;

export const ROUTINE_CHECKINS = {
  vegetables: 'routine_vegetables_done',
  walk: 'routine_walk_done',
  sleep: 'routine_sleep_done',
} as const;

export type ManualRoutine = keyof typeof ROUTINE_CHECKINS;
export type RoutineCheckins = Partial<Record<(typeof ROUTINE_CHECKINS)[ManualRoutine], boolean>>;
export type RoutinePreferences = {
  routine_keys: string[];
  routine_water_glasses: number;
  routine_sleep_start: string;
  routine_sleep_end: string;
};

export function routineOptions(habits: Pick<Habit, 'id' | 'name'>[]) {
  return [...BUILT_IN_ROUTINES, ...habits.map((habit) => ({ key: `habit:${habit.id}`, label: habit.name }))];
}

export function validRoutineSelection(keys: string[], options: { key: string }[]) {
  return keys.length >= 1 && keys.length <= MAX_ROUTINES &&
    new Set(keys).size === keys.length && keys.every((key) => options.some((option) => option.key === key));
}

export function routineStatuses(
  preferences: RoutinePreferences,
  habits: Pick<Habit, 'id' | 'name'>[],
  checkin: RoutineCheckins & { water_ml?: number },
  foodLogged: boolean,
  habitsDone: Record<string, boolean>,
) {
  const values: Record<string, boolean> = {
    water: (checkin.water_ml ?? 0) >= preferences.routine_water_glasses * GLASS_ML,
    food: foodLogged,
    vegetables: !!checkin.routine_vegetables_done,
    walk: !!checkin.routine_walk_done,
    sleep: !!checkin.routine_sleep_done,
  };
  return routineOptions(habits).filter(({ key }) => preferences.routine_keys.includes(key)).map(({ key, label }) => ({
    key,
    label: key === 'water' ? `Vatten · ${preferences.routine_water_glasses} glas` :
      key === 'sleep' ? `Läggdags ${preferences.routine_sleep_start.slice(0, 5)}–${preferences.routine_sleep_end.slice(0, 5)}` : label,
    done: key.startsWith('habit:') ? !!habitsDone[key.slice(6)] : values[key],
  }));
}
