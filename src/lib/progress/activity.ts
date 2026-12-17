import { movementWeek } from '@/lib/activity';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import type { DatedValue } from './weight';

export type FoodDay = { logged_at: string; points: number | null };
export type Checkin = { date: string; steps: number | null; sleep_hours?: number | null };
export type Activity = { id: string; logged_at: string; duration_min: number; source: string | null; activity: string };
export type Training = { started_at: string; activity_log_id: string | null; duration_min: number | null; active_seconds: number | null };
export type Outdoor = { id: string; started_at: string; moving_seconds: number; distance_m: number };
export type Movement = { date: string; seconds: number; training?: true; outdoorMeters?: number };
export type SleepByDay = Readonly<Record<string, number | undefined>>; // Minutes per local date.

export function progressMovement(activities: readonly Activity[], training: readonly Training[], outdoor: readonly Outdoor[]): Movement[] {
  const activityDays = new Map(activities.map(({ id, logged_at }) => [id, logged_at]));
  const linked = new Set([...training.map(({ activity_log_id }) => activity_log_id), ...outdoor.map(({ id }) => id)]);
  return [
    ...activities.filter(({ id, source, duration_min }) => !linked.has(id) && source !== 'health_steps' && duration_min > 0)
      .map(({ logged_at, duration_min }) => ({ date: logged_at, seconds: duration_min * 60 })),
    ...training.map((row): Movement => ({
      date: activityDays.get(row.activity_log_id ?? '') ?? toLocalDate(new Date(row.started_at)),
      seconds: row.active_seconds ?? (row.duration_min ?? 0) * 60,
      training: true,
    })),
    ...outdoor.map((row): Movement => ({
      date: activityDays.get(row.id) ?? toLocalDate(new Date(row.started_at)),
      seconds: row.moving_seconds,
      outdoorMeters: row.distance_m,
    })),
  ];
}

export function stepsPerDay(activities: readonly Activity[], checkins: readonly Checkin[]) {
  const steps = new Map<string, number>();
  for (const row of activities) {
    if (row.source !== 'health_steps') continue;
    const count = row.activity.match(/^([\d\s]+) steg$/);
    if (!count) continue;
    const value = Number(count[1].replace(/\s/g, ''));
    if (Number.isSafeInteger(value)) steps.set(row.logged_at, Math.max(steps.get(row.logged_at) ?? 0, value));
  }
  // Hälsa stores the exact count here, including days that have no matching activity row.
  for (const { date, steps: count } of checkins) {
    if (count != null && Number.isSafeInteger(count) && count >= 0) steps.set(date, count);
  }
  return steps;
}

export function summarizeProgressWeek(
  start: string, today: string, food: readonly FoodDay[], loggedDates: ReadonlySet<string>,
  movement: readonly Movement[], steps: ReadonlyMap<string, number>, sleep: SleepByDay = {},
) {
  const end = shiftLocalDate(start, 6);
  const inWeek = (date: string) => date >= start && date <= end && date <= today;
  const dailyPoints = new Map<string, number | null>();
  for (const { logged_at: date, points } of food) {
    if (!inWeek(date) || dailyPoints.get(date) === null) continue;
    dailyPoints.set(date, points === null ? null : (dailyPoints.get(date) ?? 0) + points);
  }
  const pointDays = [...dailyPoints.values()].filter((value): value is number => value !== null);
  const active = movement.filter(({ date }) => inWeek(date));
  const stepDays = [...steps].filter(([date]) => inWeek(date));
  const nights = Object.entries(sleep)
    .filter(([date, minutes]) => inWeek(date) && minutes != null && Number.isFinite(minutes) && minutes > 0);
  return {
    averagePoints: pointDays.length ? pointDays.reduce((sum, points) => sum + points, 0) / pointDays.length : null,
    loggedDays: [...loggedDates].filter(inWeek).length,
    activeMinutes: Math.round(active.reduce((sum, { seconds }) => sum + seconds, 0) / 60),
    trainingCount: active.filter(({ training }) => training).length,
    outdoorCount: active.filter(({ outdoorMeters }) => outdoorMeters != null).length,
    outdoorKm: active.reduce((sum, { outdoorMeters }) => sum + (outdoorMeters ?? 0), 0) / 1000,
    steps: stepDays.length ? stepDays.reduce((sum, [, count]) => sum + count, 0) : null,
    sleepMinutes: nights.length ? Math.round(nights.reduce((sum, [, minutes]) => sum + (minutes ?? 0), 0) / nights.length) : null,
  };
}

export function progressStreak(today: string, dates: Iterable<string>) {
  const weeks = new Set([...dates].filter((date) => date <= today).map((date) => movementWeek(date).start));
  let { start } = movementWeek(today);
  if (!weeks.has(start)) start = shiftLocalDate(start, -7);
  let count = 0;
  while (weeks.has(start)) {
    count++;
    start = shiftLocalDate(start, -7);
  }
  return count;
}

export function progressMilestones(weights: readonly DatedValue[], startWeight: number | null, movement: readonly Movement[]) {
  const lowest = weights.reduce((best, { value }) => Number.isFinite(value) && value > 0 ? Math.min(best, value) : best, Infinity);
  return {
    firstKilo: startWeight != null && lowest <= startWeight - 1,
    fivePercent: startWeight != null && lowest <= startWeight * 0.95,
    tenSessions: movement.filter(({ training }) => training).length >= 10,
    fiveKm: movement.reduce((sum, { outdoorMeters }) => sum + (outdoorMeters ?? 0), 0) >= 5000,
  };
}
