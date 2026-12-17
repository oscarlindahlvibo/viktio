// Training programs and the logic behind strength sessions: weight suggestions and records.

export interface ProgramExercise {
  slug: string;
  sets: number;
  /** Target reps, e.g. "8–12", or seconds for timed exercises. */
  reps: string;
  timed?: boolean;
  restSec: number;
}

export interface ProgramDay {
  name: string;
  exercises: ProgramExercise[];
}

export interface Program {
  key: string;
  name: string;
  description: string;
  level: 'beginner' | 'intermediate';
  location: 'home' | 'gym';
  perWeek: number;
  minutes: number;
  days: ProgramDay[];
}

const ex = (slug: string, sets: number, reps: string, restSec = 75, timed = false): ProgramExercise => ({ slug, sets, reps, restSec, timed });

export const PROGRAMS: Program[] = [
  {
    key: 'home-start',
    name: 'Hemma – kom igång',
    description: 'Helkropp med kroppsvikt. Perfekt start om du inte tränat på ett tag.',
    level: 'beginner',
    location: 'home',
    perWeek: 3,
    minutes: 25,
    days: [
      { name: 'Pass A', exercises: [ex('knaboj', 3, '10–15'), ex('armhavningar-kna', 3, '6–12'), ex('hoftlyft', 3, '12–15'), ex('plankan', 3, '20–40', 45, true), ex('hampelmannen', 2, '30', 45, true)] },
      { name: 'Pass B', exercises: [ex('utfall', 3, '8–12'), ex('dips-stol', 3, '8–12'), ex('superman', 3, '10–12'), ex('dead-bug', 3, '8–12'), ex('vaggsittning', 2, '30–45', 60, true)] },
    ],
  },
  {
    key: 'home-hiit',
    name: 'Hemma – styrka & HIIT',
    description: 'Tuffare hemmaprogram som kombinerar styrka och pulshöjande intervaller.',
    level: 'intermediate',
    location: 'home',
    perWeek: 3,
    minutes: 35,
    days: [
      { name: 'Ben & bål', exercises: [ex('bulgarisk-utfallsbojning', 3, '8–12'), ex('goblet-squat', 3, '10–15'), ex('rumansk-marklyft', 3, '10–12'), ex('mountain-climbers', 3, '30', 30, true), ex('sidoplanka', 3, '30', 30, true)] },
      { name: 'Överkropp & puls', exercises: [ex('armhavningar', 4, '8–15'), ex('hantelrodd', 3, '10–12'), ex('axelpress', 3, '8–12'), ex('burpees', 3, '30', 45, true), ex('plankan', 3, '45', 30, true)] },
      { name: 'Helkropp', exercises: [ex('kettlebell-swing', 4, '15'), ex('knaboj', 3, '15–20'), ex('hantelpress', 3, '10–12'), ex('hopprep', 4, '45', 30, true), ex('dead-bug', 3, '10–12')] },
    ],
  },
  {
    key: 'gym-fullbody',
    name: 'Gym – helkropp',
    description: 'Tre helkroppspass i veckan med basövningar för styrka.',
    level: 'beginner',
    location: 'gym',
    perWeek: 3,
    minutes: 45,
    days: [
      { name: 'Pass A', exercises: [ex('benpress', 3, '10–12', 90), ex('hantelpress', 3, '8–12', 90), ex('latsdrag', 3, '10–12', 90), ex('larcurl', 2, '10–12'), ex('plankan', 3, '30–45', 45, true)] },
      { name: 'Pass B', exercises: [ex('goblet-squat', 3, '10–12', 90), ex('sittande-rodd', 3, '10–12', 90), ex('axelpress', 3, '8–12', 90), ex('hoftlyft', 3, '12–15'), ex('dead-bug', 3, '10')] },
    ],
  },
  {
    key: 'gym-upper-lower',
    name: 'Gym – över/underkropp',
    description: 'Fyra pass i veckan för dig som vill bli starkare. Tunga basövningar med progression.',
    level: 'intermediate',
    location: 'gym',
    perWeek: 4,
    minutes: 55,
    days: [
      { name: 'Underkropp 1', exercises: [ex('knaboj-skivstang', 4, '6–8', 150), ex('rumansk-marklyft', 3, '8–10', 120), ex('benpress', 3, '10–12', 90), ex('tahavningar', 3, '12–15', 60), ex('plankan', 3, '45', 45, true)] },
      { name: 'Överkropp 1', exercises: [ex('bankpress', 4, '6–8', 150), ex('latsdrag', 4, '8–10', 90), ex('axelpress', 3, '8–10', 90), ex('sittande-rodd', 3, '10–12', 90), ex('triceps-pushdown', 2, '12–15', 60)] },
      { name: 'Underkropp 2', exercises: [ex('marklyft', 4, '5–6', 180), ex('bulgarisk-utfallsbojning', 3, '8–10', 90), ex('hip-thrust', 3, '8–12', 90), ex('larcurl', 3, '10–12', 60), ex('sidoplanka', 3, '30', 30, true)] },
      { name: 'Överkropp 2', exercises: [ex('hantelpress', 4, '8–10', 120), ex('chins', 3, '5–10', 120), ex('hantelrodd', 3, '10–12', 90), ex('sidolyft', 3, '12–15', 60), ex('bicepscurl', 2, '10–12', 60)] },
    ],
  },
];

export const programByKey = (key: string | null | undefined) => PROGRAMS.find((p) => p.key === key) ?? null;

export function topOfRange(reps: string): number {
  const nums = reps.match(/\d+/g)?.map(Number) ?? [];
  return nums.length ? Math.max(...nums) : 0;
}

export interface LoggedSet {
  reps: number | null;
  weight_kg: number | null;
}

export interface PreviousTrainingSession {
  completedAsPlanned: boolean;
  sets: LoggedSet[];
}

export function suggestWeight(previous: PreviousTrainingSession[], reps: string, plannedSets: number): number | null {
  const latest = previous[0]?.sets ?? [];
  const weight = Math.max(0, ...latest.map((set) => set.weight_kg ?? 0));
  if (weight <= 0) return null;
  const top = topOfRange(reps);
  const recent = previous.slice(0, 2);
  const ready = top > 0 && recent.length === 2 && recent.every((session) =>
    session.completedAsPlanned && session.sets.length >= plannedSets &&
    session.sets.every((set) => set.weight_kg === weight && (set.reps ?? 0) >= top));
  if (!ready) return weight;
  return Math.round((weight + (weight >= 40 ? 2.5 : 1)) * 2) / 2;
}

export interface TrainingClock {
  activeMs: number;
  pausedMs: number;
  checkpoint: number;
}

export function advanceTrainingClock(clock: TrainingClock, now: number, paused: boolean, restEndsAt?: number): TrainingClock {
  const elapsed = Math.max(0, now - clock.checkpoint);
  const restMs = Math.max(0, (restEndsAt ?? clock.checkpoint) - clock.checkpoint);
  const pauseMs = paused ? elapsed : Math.min(restMs, elapsed);
  return { activeMs: clock.activeMs + elapsed - pauseMs, pausedMs: clock.pausedMs + pauseMs, checkpoint: now };
}

// Epley estimate of a one-rep max, used to compare sets with different reps.
export function estimatedOneRepMax(weightKg: number, reps: number): number {
  if (!weightKg || !reps) return 0;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function sessionMet(categories: string[]): number {
  if (categories.length === 0) return 5;
  const hiitShare = categories.filter((c) => c === 'hiit').length / categories.length;
  return 5 + hiitShare * 3;
}

export interface SessionPayload {
  id: string;
  name: string;
  program_key: string | null;
  program_day: number | null;
  next_program_day: number | null;
  started_at: string;
  finished_at: string;
  logged_at: string;
  active_seconds: number;
  paused_seconds: number;
  estimated_kcal: number;
  bonus_points: number;
  completed_as_planned: boolean;
  timing_log?: WorkoutTimingLog;
  sets: {
    exercise_slug: string;
    exercise_name: string;
    set_number: number;
    reps: number | null;
    duration_sec: number | null;
    weight_kg: number | null;
  }[];
}

export interface WorkoutTimingLog {
  version: 1;
  total_ms: number;
  active_ms: number;
  rest_ms: number;
  paused_ms: number;
  sets: {
    exercise_index: number;
    exercise_slug: string;
    set_number: number;
    started_at: string | null;
    finished_at: string | null;
    active_ms: number | null;
    rest_ms: number | null;
  }[];
}
