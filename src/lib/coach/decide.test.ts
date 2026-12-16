import { describe, expect, it } from 'vitest';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { decide, type CoachContext, type CoachEvent, type CoachImpression, type SupportChoice } from './decide';
import { COACH_TEXTS, coachReviewExport } from './texts';

const now = new Date(2026, 11, 16, 9);
const today = toLocalDate(now);
const help = (choice: SupportChoice): CoachEvent => ({ kind: 'help', choice });
const start = { kind: 'start' } as const;
const returnEvent = { kind: 'return' } as const;
const logged = { kind: 'logged', domain: 'food' } as const;
const training = { kind: 'training', completed: true, setsSaved: true } as const;
const walkLog = { kind: 'logged', domain: 'routine', routineKey: 'walk' } as const;
const water = { ml: 250, goalMl: 1500 };
const waterRoutine = [{ key: 'water', done: false }];
const sleepRoutine = [{ key: 'sleep', done: false }];
const sleep = { windowStart: '22:30', windowEnd: '00:30' };
const at = (hours: number, minutes = 0) => new Date(2026, 11, 16, hours, minutes);
const history = (message_id: string, event_kind: CoachEvent['kind'] = 'help', daysAgo = 0): CoachImpression =>
  ({ message_id, event_kind, local_day: shiftLocalDate(today, -daysAgo) });

function choose(event: CoachEvent, patch: Partial<CoachContext> = {}) {
  return decide({ event, now, viewedDay: today, pointsPaused: false, history: [], ...patch })?.id ?? null;
}

describe('coachens händelser och signaler', () => {
  it.each([
    ['morgon med vald vattenrutin', start, { water, routines: waterRoutine }, 'V01'],
    ['eftermiddag med vald vattenrutin', start, { now: at(14), water, routines: waterRoutine }, 'V04'],
    ['lunchtid utan vattenfönster', start, { now: at(12), water, routines: waterRoutine }, null],
    ['före morgonfönstret', start, { now: at(7), water, routines: waterRoutine }, null],
    ['uppnått vattenmål', start, { water: { ml: 1500, goalMl: 1500 }, routines: waterRoutine }, null],
    ['okänd vattenstatus', start, { routines: waterRoutine }, null],
    ['utan vald vattenrutin', start, { water }, null],
    ['vid vätskebegränsning', start, { water: { ...water, restricted: true }, routines: waterRoutine }, null],
    ['ingen dubbel bekräftelse efter vattenlogg', { kind: 'logged', domain: 'water' }, { water, routines: waterRoutine }, null],
    ['valt sömnfönster före midnatt', start, { now: at(22, 30), sleep, routines: sleepRoutine }, 'Å03'],
    ['valt sömnfönster efter midnatt', start, { now: at(0, 29), sleep, routines: sleepRoutine }, 'Å03'],
    ['valt sömnfönster slutar', start, { now: at(0, 30), sleep, routines: sleepRoutine }, null],
    ['redan avklarad sömnrutin', start, { now: at(23), sleep, routines: [{ key: 'sleep', done: true }] }, null],
    ['sömnfönster kräver vald rutin', start, { now: at(23), sleep }, null],
    ['efter fullständigt sparat pass', training, {}, 'T09'],
    ['efter kortare sparat pass', { ...training, completed: false }, {}, 'T10'],
    ['avbrutet pass utan sparade set', { ...training, completed: false, setsSaved: false }, {}, null],
    ['bekräftad rörelserutin', walkLog, { routines: [{ key: 'walk', done: true }] }, 'C04'],
    ['rörelserutinen väntar fortfarande', walkLog, { routines: [{ key: 'walk', done: false }] }, null],
    ['återkomst efter tre dagar', returnEvent, { lastLoggedDay: shiftLocalDate(today, -3) }, 'R04'],
    ['två dagar utlöser inget kort', returnEvent, { lastLoggedDay: shiftLocalDate(today, -2) }, null],
    ['okänd senaste dag', returnEvent, {}, null],
    ['matlogg med valt stöd och nollsaldo', logged, { food: { entries: 2, baseBalance: 0, coachingEnabled: true } }, 'S17'],
    ['matlogg med valt stöd och negativt saldo', logged, { food: { entries: 2, baseBalance: -2, coachingEnabled: true } }, 'S17'],
    ['matlogg med positivt saldo', logged, { food: { entries: 2, baseBalance: 1, coachingEnabled: true } }, null],
    ['matlogg med okänt saldo', logged, { food: { entries: 2, baseBalance: null, coachingEnabled: true } }, null],
    ['matlogg utan valt stöd', logged, { food: { entries: 2, baseBalance: 0 } }, null],
    ['tom matlogg utlöser inget hungerråd', logged, { food: { entries: 0, baseBalance: 0, coachingEnabled: true } }, null],
    ['tidigare dag är i läsläge', start, { viewedDay: '2026-12-15', water, routines: waterRoutine }, null],
    ['framtida dag är i läsläge', start, { viewedDay: '2026-12-17', water, routines: waterRoutine }, null],
  ] satisfies [string, CoachEvent, Partial<CoachContext>, string | null][])('%s', (_, event, patch, expected) => {
    expect(choose(event, patch)).toBe(expected);
  });

  it.each([
    ['urge', 'C10'], ['stress', 'S09'], ['boredom', 'S11'], ['hard_day', 'R01'], ['movement', 'C11'],
    ['write', 'C02'], ['hungry', 'C06'], ['unsure', 'C07'], ['eating_concern', 'C01'],
  ] satisfies [SupportChoice, string][])('ger ett konkret förslag för %s', (choice, expected) => {
    const message = decide({ event: help(choice), now, viewedDay: today, pointsPaused: false, history: [] });
    expect(message?.id).toBe(expected);
    expect(message?.suggestion).toBeTruthy();
  });

  it('ger utrymme för återhämtning vid genomförd rörelse eller självrapporterad dålig sömn', () => {
    expect(choose(help('movement'), { training: { minutes: 5 } })).toBe('C15');
    expect(choose(help('movement'), { sleep: { quality: 2 } })).toBe('C15');
  });

  it('använder kvällssug endast på kvällen', () => {
    expect(choose(help('urge'), { now: at(19) })).toBe('S01');
  });
});

describe('coachens frekvens och säkerhet', () => {
  const meal = { entries: 3, baseBalance: -2, coachingEnabled: true };
  const fullDay = [history('R04', 'return'), history('T09', 'training'), history('S09')];

  it('begränsar till ett proaktivt meddelande per händelsetyp och lokal dag', () => {
    expect(choose(start, { water, routines: waterRoutine, history: [history('V04', 'start')] })).toBeNull();
    expect(choose(training, { history: [history('T10', 'training', 1)] })).toBe('T09');
  });

  it('låter en annan händelsetyp använda en återstående plats', () => {
    expect(choose(logged, { food: meal, history: fullDay.slice(0, 2) })).toBe('S17');
  });

  it('tillåter två uttryckliga förfrågningar med olika svar samma dag', () => {
    expect(choose(help('stress'), { history: [history('S09')] })).toBe('C08');
  });

  it('begränsar till tre coachmeddelanden även när hjälp efterfrågas', () => {
    expect(choose(logged, { food: meal, history: fullDay })).toBeNull();
    expect(choose(help('hungry'), { history: fullDay })).toBeNull();
  });

  it('spärrar en mall över händelsetyper och i 13 efterföljande kalenderdagar', () => {
    expect(choose(help('stress'), { history: [history('S09', 'logged', 13)] })).toBe('C08');
    expect(choose(help('stress'), { history: [history('S09', 'logged', 14)] })).toBe('S09');
  });

  it('returnerar null när alla matchande mallar har visats nyligen', () => {
    expect(choose(help('stress'), { history: [history('S09', 'help', 13), history('C08', 'help', 5)] })).toBeNull();
  });

  it('väljer bort saldobaserade mallar under både vanlig paus och ålderspaus', () => {
    expect(choose(logged, { food: meal, pointsPaused: true })).toBeNull();
    expect(choose(logged, { food: meal, pauseReason: 'age' })).toBeNull();
    expect(choose(help('hungry'), { pointsPaused: true })).toBe('C06');
    expect(choose(training, { pauseReason: 'age' })).toBe('T09');
  });

  it('ger vårdstöd före val, ålderspaus, dagstak och upprepningsspärr', () => {
    expect(choose(help('eating_concern'), { pointsPaused: true, pauseReason: 'age', history: [...fullDay, history('C01')] })).toBe('C01');
    expect(choose(help('movement'), { safety: { selfReportedBingeOrCompensation: true }, history: fullDay })).toBe('C01');
    expect(choose(logged, { food: meal, safety: { confirmedVeryLowDays: 2 } })).toBe('C01');
  });

  it('skiljer på enstaka bekräftat lågt intag och upprepad signal', () => {
    expect(choose(logged, { food: meal, safety: { confirmedVeryLowDays: 1 } })).toBe('S17');
    expect(choose(logged, { food: { ...meal, entries: 1 } })).toBe('S17');
  });

  it('låter avstängda proaktiva kort lämna uttryckligt stöd åtkomligt', () => {
    expect(choose(start, { water, routines: waterRoutine, proactiveEnabled: false })).toBeNull();
    expect(choose(help('hungry'), { proactiveEnabled: false })).toBe('C06');
  });

  it('exporterar alla ogranskade mallar med unika id och metadata', () => {
    expect(COACH_TEXTS.filter(({ id }) => !id.startsWith('C'))).toHaveLength(80);
    expect(new Set(COACH_TEXTS.map(({ id }) => id)).size).toBe(COACH_TEXTS.length);
    expect(coachReviewExport()).toHaveLength(COACH_TEXTS.length);
    for (const message of COACH_TEXTS) {
      expect(message).toMatchObject({ reviewed: false, reviewed_by: null, reviewed_at: null });
      expect(message.condition).toBeTruthy();
      expect([message.text, message.suggestion].join(' ')).not.toMatch(/!|förtjäna|kompensera|hoppa över/i);
      if (message.pausedAllowed) expect([message.text, message.suggestion].join(' ')).not.toMatch(/poäng|vikt|kalori/i);
    }
  });
});
