import type { OutdoorActivity } from './math';

export type StepKind = 'warmup' | 'run' | 'walk' | 'easy' | 'fast' | 'cooldown';
export type GuidedStep = { kind: StepKind; seconds: number };
export type GuidedWorkout = {
  id: string;
  title: string;
  summary: string;
  activity: OutdoorActivity;
  steps: GuidedStep[];
};
export type PlanSession = GuidedWorkout & { planId: string; week: number; session: number };
export type GuidedPlan = {
  id: string;
  title: string;
  summary: string;
  level: string;
  activity: OutdoorActivity;
  weeks: PlanSession[][];
};
/** What a saved outdoor session remembers about its guidance. */
export type GuidedRecord = {
  workout_id: string;
  title: string;
  plan_id: string | null;
  week: number | null;
  session: number | null;
  completed: boolean;
};

const MIN = 60;

type Interval = {
  warmup?: number; reps: number; work: number; rest: number; cooldown?: number;
  workKind?: StepKind; restKind?: StepKind; warmupKind?: StepKind;
};

/** Expands warm-up, repeated work and rest, and cool-down into a flat list. The last rest is dropped before the cool-down. */
export function intervalSteps({ warmup = 5 * MIN, reps, work, rest, cooldown = 5 * MIN, workKind = 'run', restKind = 'walk', warmupKind = 'warmup' }: Interval) {
  const steps: GuidedStep[] = [];
  if (warmup > 0) steps.push({ kind: warmupKind, seconds: warmup });
  for (let rep = 0; rep < reps; rep++) {
    steps.push({ kind: workKind, seconds: work });
    if (rest > 0 && rep < reps - 1) steps.push({ kind: restKind, seconds: rest });
  }
  if (cooldown > 0) steps.push({ kind: 'cooldown', seconds: cooldown });
  return steps;
}

const continuous = (minutes: number, kind: StepKind = 'run') =>
  [{ kind: 'warmup', seconds: 5 * MIN }, { kind, seconds: minutes * MIN }, { kind: 'cooldown', seconds: 5 * MIN }] as GuidedStep[];

export function durationText(seconds: number) {
  if (seconds < MIN) return `${seconds} s`;
  const minutes = Math.floor(seconds / MIN);
  const rest = seconds % MIN;
  return rest ? `${minutes}:${String(rest).padStart(2, '0')} min` : `${minutes} min`;
}

function plan(id: string, title: string, summary: string, level: string, activity: OutdoorActivity,
  weeks: { title: string; summary: string; steps: GuidedStep[] }[][]): GuidedPlan {
  return {
    id, title, summary, level, activity,
    weeks: weeks.map((sessions, w) => sessions.map((session, s) => ({
      ...session, activity, id: `plan:${id}:${w + 1}:${s + 1}`, planId: id, week: w + 1, session: s + 1,
    }))),
  };
}

function repeatWeek(reps: number, work: number, rest: number) {
  const steps = intervalSteps({ reps, work, rest });
  const title = `${reps} × ${durationText(work)} löpning`;
  const summary = `Spring ${durationText(work)}, gå ${durationText(rest)}. Uppvärmning och nedvarvning ingår.`;
  return [1, 2, 3].map(() => ({ title, summary, steps }));
}

function runWeek(minutes: number[]) {
  return minutes.map((min) => ({
    title: `${min} min löpning`, summary: `Spring ${min} minuter i ett lugnt tempo där du kan prata.`, steps: continuous(min),
  }));
}

export const PLANS: GuidedPlan[] = [
  plan('kom-igang', 'Kom igång med löpning', 'Från korta intervaller till 30 minuters löpning på åtta veckor. Tre pass i veckan.', 'Nybörjare', 'run', [
    repeatWeek(8, 1 * MIN, 90),
    repeatWeek(6, 90, 2 * MIN),
    repeatWeek(6, 2 * MIN, 90),
    repeatWeek(4, 4 * MIN, 2 * MIN),
    repeatWeek(3, 6 * MIN, 2 * MIN),
    repeatWeek(2, 10 * MIN, 2 * MIN),
    runWeek([18, 20, 22]),
    runWeek([25, 28, 30]),
  ]),
  plan('snabbare-5', 'Snabbare 5 km', 'Sex veckor med ett lugnt pass, ett intervallpass och ett tempopass varje vecka.', 'Van löpare', 'run',
    [[1, 6, 90], [2, 6, 90], [3, 5, 2 * MIN], [4, 4, 2 * MIN], [5, 3, 2 * MIN], [2, 4, 2 * MIN]].map(([work, reps, rest], w) => [
      { title: `Lugnt ${25 + w * 2} min`, summary: 'Ett lugnt pass där du kan prata hela tiden.', steps: continuous(25 + w * 2, 'easy') },
      {
        title: `${reps} × ${work} min fart`, summary: `Öka tempot i ${work} min, jogga lugnt ${durationText(rest)} mellan.`,
        steps: intervalSteps({ warmup: 10 * MIN, reps, work: work * MIN, rest, cooldown: 5 * MIN, workKind: 'fast', restKind: 'easy', warmupKind: 'easy' }),
      },
      w === 5
        ? { title: 'Testlopp', summary: 'Spring så långt du orkar i jämnt tempo i 25 minuter. Jämför med vecka 1.', steps: continuous(25, 'fast') }
        : { title: `Tempo ${12 + w * 2} min`, summary: 'Ansträngande men kontrollerat tempo, där du bara orkar säga korta meningar.', steps: [{ kind: 'easy', seconds: 10 * MIN }, { kind: 'fast', seconds: (12 + w * 2) * MIN }, { kind: 'cooldown', seconds: 5 * MIN }] },
    ])),
  plan('promenad', 'Promenadintervaller', 'Fyra veckor där du växlar rask och lugn gång. Bra start om du inte vill springa.', 'Alla', 'walk',
    [[6, 2], [6, 3], [5, 4], [4, 6]].map(([reps, work]) => [1, 2, 3].map(() => ({
      title: `${reps} × ${work} min rask gång`, summary: `Gå så raskt du kan i ${work} minuter och lugnt i 2 minuter.`,
      steps: intervalSteps({ reps, work: work * MIN, rest: 2 * MIN, workKind: 'fast', restKind: 'easy' }),
    })))),
];

export const WORKOUTS: GuidedWorkout[] = [
  { id: 'pass:forsta', title: 'Första löppasset', summary: 'Spring en minut, gå en och en halv. Åtta gånger.', activity: 'run', steps: intervalSteps({ reps: 8, work: MIN, rest: 90 }) },
  {
    id: 'pass:pyramid', title: 'Pyramid', summary: 'Fartökningar på 1, 2, 3, 2 och 1 minut med lugn jogg emellan.', activity: 'run',
    steps: [{ kind: 'easy', seconds: 10 * MIN }, ...[1, 2, 3, 2, 1].flatMap((min, i, all) => [
      { kind: 'fast' as const, seconds: min * MIN }, ...(i < all.length - 1 ? [{ kind: 'easy' as const, seconds: 90 }] : [])]),
    { kind: 'cooldown', seconds: 5 * MIN }],
  },
  { id: 'pass:fartlek', title: 'Korta ryck', summary: 'Tio korta fartökningar på 30 sekunder med en minuts lugn jogg.', activity: 'run', steps: intervalSteps({ warmup: 10 * MIN, warmupKind: 'easy', reps: 10, work: 30, rest: MIN, workKind: 'fast', restKind: 'easy' }) },
  { id: 'pass:rask-gang', title: 'Rask promenad', summary: 'Tre block med fyra minuter rask gång och två minuter lugn.', activity: 'walk', steps: intervalSteps({ reps: 3, work: 4 * MIN, rest: 2 * MIN, workKind: 'fast', restKind: 'easy' }) },
  { id: 'pass:cykel', title: 'Cykelintervaller', summary: 'Fem gånger tre minuter hårdare tramp med två minuter lugnt.', activity: 'bike', steps: intervalSteps({ warmup: 10 * MIN, warmupKind: 'easy', reps: 5, work: 3 * MIN, rest: 2 * MIN, workKind: 'fast', restKind: 'easy' }) },
];

export const totalSeconds = (workout: Pick<GuidedWorkout, 'steps'>) => workout.steps.reduce((sum, step) => sum + step.seconds, 0);

export type GuidedState = { index: number; step: GuidedStep | null; remaining: number; done: boolean; progress: number };

export function guidedState(workout: Pick<GuidedWorkout, 'steps'>, elapsed: number): GuidedState {
  const total = totalSeconds(workout);
  let start = 0;
  for (let index = 0; index < workout.steps.length; index++) {
    const step = workout.steps[index];
    if (elapsed < start + step.seconds) {
      return { index, step, remaining: Math.ceil(start + step.seconds - elapsed), done: false, progress: total ? elapsed / total : 1 };
    }
    start += step.seconds;
  }
  return { index: workout.steps.length, step: null, remaining: 0, done: true, progress: 1 };
}

export function stepLabel(kind: StepKind, activity: OutdoorActivity) {
  const fast = activity === 'walk' ? 'Rask gång' : activity === 'bike' ? 'Högre tempo' : 'Fart';
  return { warmup: 'Uppvärmning', run: 'Spring', walk: 'Gå', easy: activity === 'walk' ? 'Lugn gång' : 'Lugnt', fast, cooldown: 'Nedvarvning' }[kind];
}

function spokenDuration(seconds: number) {
  const minutes = Math.floor(seconds / MIN);
  const rest = seconds % MIN;
  const parts = [minutes === 1 ? 'en minut' : minutes ? `${minutes} minuter` : '', rest ? `${rest} sekunder` : ''].filter(Boolean);
  return parts.join(' och ');
}

export function stepCue(step: GuidedStep, activity: OutdoorActivity) {
  const time = spokenDuration(step.seconds);
  switch (step.kind) {
    case 'warmup': return `Uppvärmning. ${activity === 'run' ? 'Gå raskt' : 'Börja lugnt'} i ${time}.`;
    case 'run': return `Spring i ${time}.`;
    case 'walk': return `Gå i ${time}.`;
    case 'easy': return `Lugnt tempo i ${time}.`;
    case 'fast': return `${activity === 'walk' ? 'Gå så raskt du kan' : 'Öka tempot'} i ${time}.`;
    case 'cooldown': return `Nedvarvning. ${activity === 'bike' ? 'Trampa lugnt' : 'Gå lugnt'} i ${time}.`;
  }
}

/**
 * Messages to speak when guidance moves from one moment to the next. Called with the moving time
 * before and after a tick, so a long gap still produces only the cue for the step reached.
 */
export function guidedCues(workout: Pick<GuidedWorkout, 'steps' | 'activity'>, before: number, after: number): string[] {
  if (after <= before) return [];
  const from = guidedState(workout, before);
  const to = guidedState(workout, after);
  if (to.done) return from.done ? [] : ['Det guidade passet är klart. Fint jobbat. Avsluta när du vill.'];
  const cues: string[] = [];
  if (to.index !== from.index || before <= 0) cues.push(stepCue(to.step!, workout.activity));
  else if (to.step!.seconds >= 60 && from.remaining > 10 && to.remaining <= 10) {
    const next = workout.steps[to.index + 1];
    cues.push(next ? `Tio sekunder kvar. Sedan ${stepLabel(next.kind, workout.activity).toLocaleLowerCase('sv-SE')}.` : 'Tio sekunder kvar.');
  }
  const half = totalSeconds(workout) / 2;
  if (before > 0 && before < half && after >= half) cues.push('Du är halvvägs.');
  return cues;
}

// Custom intervals are kept on the device.
const CUSTOM_KEY = 'viktio.outdoor.custom-intervals';
export type CustomInterval = { id: string; title: string; activity: OutdoorActivity; warmup: number; reps: number; work: number; rest: number; cooldown: number };

export function customWorkout(custom: CustomInterval): GuidedWorkout {
  const workKind: StepKind = custom.activity === 'run' ? 'run' : 'fast';
  const restKind: StepKind = custom.activity === 'run' ? 'walk' : 'easy';
  return {
    id: `egen:${custom.id}`, title: custom.title, activity: custom.activity,
    summary: `${custom.reps} × ${durationText(custom.work)} med ${durationText(custom.rest)} vila`,
    steps: intervalSteps({ ...custom, workKind, restKind, warmupKind: custom.activity === 'run' ? 'warmup' : 'easy' }),
  };
}

export function readCustomIntervals(): CustomInterval[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((row) => row && typeof row.id === 'string' && row.reps > 0 && row.work > 0) : [];
  } catch {
    return [];
  }
}

export function saveCustomIntervals(list: CustomInterval[]) {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list.slice(0, 20))); } catch { /* kept for this visit */ }
}

// The plan someone follows is a choice on this device; progress comes from saved sessions.
const PLAN_KEY = 'viktio.outdoor.active-plan';
export function readActivePlan(): { planId: string; startedAt: string } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null');
    return saved && PLANS.some((p) => p.id === saved.planId) && typeof saved.startedAt === 'string' ? saved : null;
  } catch {
    return null;
  }
}
export function saveActivePlan(planId: string | null) {
  try {
    if (planId) localStorage.setItem(PLAN_KEY, JSON.stringify({ planId, startedAt: new Date().toISOString() }));
    else localStorage.removeItem(PLAN_KEY);
  } catch { /* kept for this visit */ }
}

export function findWorkout(id: string | null): GuidedWorkout | PlanSession | null {
  if (!id) return null;
  for (const p of PLANS) for (const week of p.weeks) for (const s of week) if (s.id === id) return s;
  const single = WORKOUTS.find((w) => w.id === id);
  if (single) return single;
  if (id.startsWith('egen:')) {
    const custom = readCustomIntervals().find((c) => `egen:${c.id}` === id);
    return custom ? customWorkout(custom) : null;
  }
  return null;
}

/** The first session in the plan that is not yet done, given the IDs of completed workouts. */
export function nextPlanSession(planId: string, completed: Set<string>) {
  const found = PLANS.find((p) => p.id === planId);
  if (!found) return null;
  const all = found.weeks.flat();
  const next = all.find((s) => !completed.has(s.id)) ?? null;
  return { plan: found, next, done: all.filter((s) => completed.has(s.id)).length, total: all.length };
}

export function guidedRecord(workout: GuidedWorkout | PlanSession, elapsed: number): GuidedRecord {
  const planned = 'planId' in workout;
  return {
    workout_id: workout.id, title: workout.title,
    plan_id: planned ? workout.planId : null, week: planned ? workout.week : null, session: planned ? workout.session : null,
    completed: elapsed >= totalSeconds(workout) - 30,
  };
}
