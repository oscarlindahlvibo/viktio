import { movementWeek, summarizeMovement } from '@/lib/activity';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { routineStatuses, type RoutineCheckins, type RoutinePreferences } from '@/lib/routines';

export const NEXT_TRY_SUGGESTIONS = [
  'Ordna ett mellanmål som är lätt att ta med',
  'Planera en stund för rörelse i mitt tempo',
  'Ge mig själv tid att varva ner på kvällen',
  'Behålla en rutin som redan fungerar',
];

export function reflectionWeek(now: Date) {
  const today = toLocalDate(now);
  if (now.getDay() === 0) return movementWeek(today);
  if (now.getDay() === 1) return movementWeek(shiftLocalDate(today, -1));
  return null;
}

type Checkin = RoutineCheckins & { date: string; water_ml?: number };

export interface ReflectionData {
  food: { logged_at: string }[];
  checkins: Checkin[];
  movement: { logged_at: string; source: string | null; duration_min: number }[];
  habits: { id: string; name: string }[];
  habitLogs: { date: string; habit_id: string }[];
}

export function summarizeReflection(data: ReflectionData, preferences: RoutinePreferences, start: string, end: string) {
  const inWeek = (date: string) => date >= start && date <= end;
  const foodDays = new Set(data.food.filter(({ logged_at }) => inWeek(logged_at)).map(({ logged_at }) => logged_at));
  const checkins = new Map(data.checkins.filter(({ date }) => inWeek(date)).map((row) => [row.date, row]));
  const movement = summarizeMovement(data.movement.filter(({ logged_at }) => inWeek(logged_at))
    .map((row) => ({ ...row, estimated_kcal: 0 })));

  let routinesDone = 0;
  let waterMl = 0;
  for (let day = start; day <= end; day = shiftLocalDate(day, 1)) {
    const checkin = checkins.get(day);
    waterMl += checkin?.water_ml ?? 0;
    const habitsDone = Object.fromEntries(data.habitLogs.filter(({ date }) => date === day).map(({ habit_id }) => [habit_id, true]));
    routinesDone += routineStatuses(preferences, data.habits, checkin ?? {}, foodDays.has(day), habitsDone)
      .filter(({ done }) => done).length;
  }
  return { loggedDays: foodDays.size, waterMl, movementMinutes: movement.minutes, routinesDone };
}
