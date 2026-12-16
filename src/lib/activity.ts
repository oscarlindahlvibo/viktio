import { toLocalDate } from '@/lib/dates';
import type { ActivityLogEntry } from '@/lib/types';

export type Intensity = 'low' | 'moderate' | 'high';

// MET values (Compendium of Physical Activities) at moderate intensity.
export const ACTIVITIES = [
  { name: 'Promenad', met: 3.5 },
  { name: 'Rask promenad', met: 4.5 },
  { name: 'Löpning', met: 9.0 },
  { name: 'Cykling', met: 7.0 },
  { name: 'Simning', met: 7.0 },
  { name: 'Styrketräning', met: 5.0 },
  { name: 'HIIT', met: 8.0 },
  { name: 'Yoga', met: 2.5 },
  { name: 'Dans', met: 5.0 },
  { name: 'Lagidrott', met: 7.0 },
  { name: 'Skidåkning', met: 7.0 },
  { name: 'Annan aktivitet', met: 4.0 },
] as const;

const INTENSITY_FACTOR: Record<Intensity, number> = { low: 0.75, moderate: 1, high: 1.3 };

export const ACTIVITY_POINTS_PER_KCAL = 0.015;
export const MAX_DAILY_ACTIVITY_POINTS = 12;

export function metFor(activity: string): number {
  return ACTIVITIES.find((a) => a.name === activity)?.met ?? 4.0;
}

export function estimateKcal(met: number, weightKg: number, minutes: number, intensity: Intensity = 'moderate'): number {
  return Math.round(met * INTENSITY_FACTOR[intensity] * (weightKg || 75) * (minutes / 60));
}

/** @deprecated Historisk beräkning för den gamla matbudgeten. */
export function activityPoints(kcal: number): number {
  return Math.round(kcal * ACTIVITY_POINTS_PER_KCAL * 10) / 10;
}

/** @deprecated Historiska bonuspoäng. Använd rörelsetid för aktivitetsöversikter. */
export function earnedActivityPoints(entries: Pick<ActivityLogEntry, 'bonus_points'>[]): number {
  const total = entries.reduce((sum, e) => sum + (e.bonus_points || 0), 0);
  return Math.min(Math.round(total * 10) / 10, MAX_DAILY_ACTIVITY_POINTS);
}

export const NO_ACTIVITY_BONUS = 0;

export function movementWeek(date: string) {
  const start = new Date(`${date}T12:00:00`);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start: toLocalDate(start), end: toLocalDate(end) };
}

export function summarizeMovement(entries: Pick<ActivityLogEntry, 'duration_min' | 'estimated_kcal' | 'source'>[]) {
  return entries.reduce((total, entry) => {
    if (entry.source === 'health_steps') return total;
    return {
      minutes: total.minutes + (entry.duration_min ?? 0),
      kcal: total.kcal + (entry.estimated_kcal ?? 0),
    };
  }, { minutes: 0, kcal: 0 });
}
