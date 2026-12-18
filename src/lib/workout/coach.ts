import { currentSet, type SessionExercise, type Workout, type WorkoutAction } from './session';

export type Tempo = 'slow' | 'normal' | 'fast';
/** restSec null follows the program's rest for each exercise. */
export type CounterSettings = { enabled: boolean; tempo: Tempo; lastThree: boolean; restSec: number | null };
export const REST_OPTIONS = [15, 30, 45, 60, 90, 120] as const;
const KEY = 'viktio.training.counter';
const DEFAULTS: CounterSettings = { enabled: true, tempo: 'normal', lastThree: false, restSec: 30 };

export function readCounterSettings(): CounterSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return {
      enabled: saved?.enabled ?? DEFAULTS.enabled,
      tempo: ['slow', 'normal', 'fast'].includes(saved?.tempo) ? saved.tempo : DEFAULTS.tempo,
      lastThree: saved?.lastThree ?? DEFAULTS.lastThree,
      restSec: saved?.restSec === null || REST_OPTIONS.includes(saved?.restSec) ? saved.restSec : DEFAULTS.restSec,
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveCounterSettings(settings: CounterSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
}

export function repTempo(category: string, tempo: Tempo) {
  const peak = category === 'hiit' || category === 'cardio' ? [1000, 1000] : [2000, 1000];
  const factor = { slow: 4 / 3, normal: 1, fast: 2 / 3 }[tempo];
  const downMs = Math.round(peak[0] * factor);
  return { downMs, intervalMs: downMs + Math.round(peak[1] * factor) };
}

const LAST_SET = ['Sista setet. Håll ditt tempo.', 'Ett set kvar. Kör i din takt.', 'Sista setet. Fokusera på rörelsen.'];
const FINISH = ['Fint jobbat. Passet är klart.', 'Bra kämpat. Du är klar för i dag.', 'Passet är klart. Bra jobbat hela vägen.'];
const pick = (phrases: string[], random: () => number) => phrases[Math.floor(random() * phrases.length)];

const numbers = ['noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio',
  'elva', 'tolv', 'tretton', 'fjorton', 'femton', 'sexton', 'sjutton', 'arton', 'nitton'];
const tens = ['','', 'tjugo', 'trettio', 'fyrtio', 'femtio', 'sextio', 'sjuttio', 'åttio', 'nittio'];
function spokenNumber(number: number): string {
  if (number < 20) return numbers[number];
  if (number >= 100) return String(number);
  return tens[Math.floor(number / 10)] + (number % 10 ? numbers[number % 10] : '');
}

const unit = (exercise: SessionExercise) => exercise.timed ? 'sekunder' : 'reps';

function nextPhrase(state: Workout) {
  const exercise = state.exercises[state.position.exercise];
  const name = exercise.name.toLocaleLowerCase('sv-SE');
  return `Nästa: ${name}, set ${spokenNumber(state.position.set + 1)} av ${spokenNumber(exercise.sets.length)}, ${spokenNumber(currentSet(state).count)} ${unit(exercise)}.`;
}

export function clockText(ms: number, roundUp = false) {
  const seconds = (roundUp ? Math.ceil : Math.floor)(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const tail = String(seconds % 60).padStart(2, '0');
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${tail}`
    : `${minutes}:${tail}`;
}

export function workoutCues(before: Workout, after: Workout, action: WorkoutAction, counter: CounterSettings, random = Math.random) {
  const phrases: string[] = [];
  let vibrate = false;
  let stop = false;
  if (before === after) return { phrases, vibrate, stop };

  if (action.type === 'restore' || action.type === 'pause' || action.type === 'stop-counter' || action.type === 'skip') {
    return { phrases, vibrate, stop: true };
  }

  const exercise = before.exercises[before.position.exercise];
  const row = currentSet(before);
  const run = before.run;
  const wasCounting = before.phase === 'active' && !before.paused && !!run && action.type === 'tick';
  const afterRow = after.exercises[before.position.exercise]?.sets[before.position.set];
  if (wasCounting && run && afterRow) {
    const interval = run.intervalMs;
    const elapsed = afterRow.activeMs;
    if (exercise.timed && afterRow.status === 'pending') {
      const remaining = row.count * interval - elapsed;
      const previous = row.count * interval - row.activeMs;
      const crossed = (ms: number) => previous > ms && remaining <= ms;
      if (crossed(3000)) phrases.push('Tre, två, ett.');
      else {
        if (crossed(row.count * interval / 2)) phrases.push('Halva tiden har gått.');
        if (crossed(10000)) phrases.push('Tio sekunder kvar.');
      }
    } else if (!exercise.timed && counter.enabled) {
      const rep = Math.floor(elapsed / interval);
      if (rep > Math.floor(row.activeMs / interval) && (!counter.lastThree || rep > row.count - 3)) {
        phrases.push(`${spokenNumber(rep)}.`);
      }
    }
  }

  if (row?.status === 'pending' && afterRow?.status === 'done') {
    vibrate = true;
    stop = !wasCounting;
    if (after.rest) phrases.push(`Vila ${spokenNumber(after.rest.totalMs / 1000)} sekunder.`);
    else phrases.push('Setet är klart.');
  } else if (before.rest && !after.rest && after.phase === 'ready') {
    vibrate = true;
    stop = true;
    phrases.push(nextPhrase(after));
  } else if (before.rest && after.rest && action.type === 'tick' && !before.paused) {
    if (before.rest.leftMs > 3000 && after.rest.leftMs <= 3000) phrases.push('Tre, två, ett.');
    else if (before.rest.leftMs > 10000 && after.rest.leftMs <= 10000) phrases.push('Tio sekunder kvar.');
  } else if (action.type === 'start' && after.phase === 'ready') {
    const sets = spokenNumber(exercise.sets.length);
    const count = spokenNumber(row.count);
    const target = exercise.timed ? `${count} sekunder` : count;
    phrases.push(`${exercise.name}. ${sets[0].toLocaleUpperCase('sv-SE') + sets.slice(1)} ${exercise.sets.length === 1 ? 'set med' : 'set om'} ${target}. Börja när du är redo.`);
  } else if (action.type === 'start-set' && after.phase === 'active') {
    stop = true;
    const left = after.exercises.reduce((total, item) => total + item.sets.filter((set) => set.status === 'pending').length, 0);
    if (left === 1) phrases.push(pick(LAST_SET, random));
    if (after.run) phrases.push(exercise.timed ? `Börja. ${spokenNumber(row.count)} sekunder.` : 'Börja.');
  } else if (action.type === 'finish' && after.phase === 'finished') {
    stop = true;
    if (!after.stoppedForPain) phrases.push(pick(FINISH, random));
  }
  return { phrases, vibrate, stop };
}
