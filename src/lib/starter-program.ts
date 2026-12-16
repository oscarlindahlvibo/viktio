import { toLocalDate } from '@/lib/dates';

export const STARTER_KEY = 'kom-igang';

type SessionKind = 'walk' | 'strength';
type StarterWeek = {
  walkMinutes: [number, number];
  required: SessionKind[];
  optional: SessionKind[];
  strengthSets: number;
};

export const STARTER_WEEKS: StarterWeek[] = [
  { walkMinutes: [5, 5], required: ['walk', 'strength', 'walk'], optional: [], strengthSets: 1 },
  { walkMinutes: [5, 8], required: ['walk', 'strength', 'walk'], optional: ['walk', 'strength'], strengthSets: 1 },
  { walkMinutes: [8, 10], required: ['walk', 'strength', 'walk', 'walk'], optional: ['strength'], strengthSets: 2 },
  { walkMinutes: [10, 15], required: ['walk', 'strength', 'walk', 'walk'], optional: ['strength'], strengthSets: 2 },
];

export const STARTER_STRENGTH = [
  { slug: 'uppresning-stol', name: 'Uppresning från stadig stol', easy: 'Res dig en liten bit med stöd av händerna.' },
  { slug: 'vaggpress', name: 'Väggpress', easy: 'Stå närmare väggen och gör en mindre rörelse.' },
  { slug: 'tahavningar', name: 'Tåhävning med stöd', easy: 'Sitt stadigt och lyft hälarna medan tårna är kvar i golvet.' },
];

export type StarterEnrollment = {
  next_day: number;
  started_at: string;
  starter_deferred_until: string | null;
  starter_deferred_day: number | null;
};

export function localDatePlus(date: string, days: number) {
  const local = new Date(`${date}T12:00:00`);
  local.setDate(local.getDate() + days);
  return toLocalDate(local);
}

// Keep each repeat or level change in a new range so an older pass can't advance the current plan.
const ATTEMPT_SIZE = 100;
const WEEK_SIZE = 10;

export function starterWeek(plan: StarterEnrollment, today: string) {
  const week = Math.floor(plan.next_day % ATTEMPT_SIZE / WEEK_SIZE);
  const slot = plan.next_day % WEEK_SIZE;
  const definition = STARTER_WEEKS[week];
  if (!definition || slot > definition.required.length + definition.optional.length) return null;
  const started = toLocalDate(new Date(plan.started_at));
  const day = [...definition.required, ...definition.optional][slot];
  const requiredDone = slot >= definition.required.length;
  const expired = today >= localDatePlus(started, 7);
  const deferredUntil = plan.starter_deferred_day === plan.next_day ? plan.starter_deferred_until : null;
  return {
    ...definition,
    week,
    slot,
    day,
    requiredDone,
    expired,
    deferredUntil,
    canStart: !!day && (!deferredUntil || deferredUntil <= today),
    canAdvance: requiredDone && !expired && week < STARTER_WEEKS.length - 1,
  };
}

export function changeStarterWeek(plan: StarterEnrollment, today: string, advance: boolean, now: string) {
  const state = starterWeek(plan, today);
  if (!state || (advance && !state.canAdvance)) return null;
  return {
    next_day: (Math.floor(plan.next_day / ATTEMPT_SIZE) + 1) * ATTEMPT_SIZE + (state.week + Number(advance)) * WEEK_SIZE,
    started_at: now,
    starter_deferred_until: null,
    starter_deferred_day: null,
  };
}

export function deferStarterSession(plan: StarterEnrollment, today: string, date: string) {
  if (!starterWeek(plan, today)?.day || date <= today || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return { starter_deferred_until: date, starter_deferred_day: plan.next_day };
}

export function starterWalkMinutes(week: StarterWeek, easier: boolean): [number, number] {
  return easier ? [2, 3] : week.walkMinutes;
}
