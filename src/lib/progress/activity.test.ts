import { describe, expect, it } from 'vitest';
import { progressMilestones, progressMovement, progressStreak, stepsPerDay, summarizeProgressWeek } from './activity';

const today = '2026-12-17';
const monday = '2026-12-14';
const thursday = today;
const nextWeek = '2026-12-21';

describe('veckosammanfattning', () => {
  it('räknar länkade rörelser en gång och använder faktisk aktiv tid', () => {
    const log = (id: string, duration_min: number, source: string) => ({ id, duration_min, source, logged_at: monday, activity: '' });
    expect(progressMovement([
      log('t', 22, 'training'), log('o', 33, 'outdoor'), log('manual', 14, 'manual'), log('s', 28, 'health_steps'),
    ], [
      { started_at: '2026-12-13T23:59:00Z', duration_min: 22, active_seconds: 1301, activity_log_id: 't' },
      { started_at: '2026-12-16T13:00:00Z', duration_min: 3, active_seconds: null, activity_log_id: null },
    ], [
      { id: 'o', started_at: '2026-12-13T23:59:00Z', moving_seconds: 1997, distance_m: 5025 },
    ])).toEqual([
      { date: monday, seconds: 840 },
      { date: monday, seconds: 1301, training: true },
      { date: '2026-12-16', seconds: 180, training: true },
      { date: monday, seconds: 1997, outdoorMeters: 5025 },
    ]);
  });

  it('använder exakta steg från dagsloggen med aktivitetsrader som reserv', () => {
    const log = (logged_at: string, activity: string, source = 'health_steps') => ({ id: '', duration_min: 0, source, logged_at, activity });
    const steps = stepsPerDay([
      log(monday, '6\u00a0955 steg'), log(monday, '7 000 steg'), log(thursday, '8\u202f215 steg'),
      log(nextWeek, '300 steg', 'manual'), log(nextWeek, 'Okänt'),
    ], [{ date: monday, steps: 7100 }, { date: '2026-12-15', steps: 0 }]);
    expect(Object.fromEntries(steps)).toEqual({ [monday]: 7100, [thursday]: 8215, '2026-12-15': 0 });
  });

  it('räknar enbart dagar i vald vecka hittills och snittar dagar med komplett poängvärde', () => {
    const result = summarizeProgressWeek(monday, today, [
      { logged_at: monday, points: 15 }, { logged_at: monday, points: 5 }, { logged_at: thursday, points: 0 },
      { logged_at: '2026-12-16', points: null }, { logged_at: '2026-12-16', points: 10 },
      { logged_at: '2026-12-18', points: 100 }, { logged_at: '2026-12-13', points: 75 },
    ], new Set([monday, thursday, '2026-12-16', '2026-12-19']), [
      { date: monday, seconds: 1700, training: true },
      { date: thursday, seconds: 740, outdoorMeters: 1850 },
      { date: '2026-12-18', seconds: 750, outdoorMeters: 2000 },
      { date: nextWeek, seconds: 600, training: true },
    ], new Map([[monday, 2900], [thursday, 0], [nextWeek, 21_500]]), {
      [monday]: 440, [thursday]: 400, [nextWeek]: 500, '2026-12-16': 0,
    });
    expect(result).toEqual({ averagePoints: 10, loggedDays: 3, activeMinutes: 41,
      trainingCount: 1, outdoorCount: 1, outdoorKm: 1.85, steps: 2900, sleepMinutes: 420 });
  });

  it('skiljer saknade värden från uppmätta noll steg och väljer historisk vecka', () => {
    const empty = summarizeProgressWeek(monday, today, [], new Set(), [], new Map());
    expect(empty).toEqual({ averagePoints: null, loggedDays: 0, activeMinutes: 0,
      trainingCount: 0, outdoorCount: 0, outdoorKm: 0, steps: null, sleepMinutes: null });
    const earlier = '2026-12-08';
    expect(summarizeProgressWeek('2026-12-07', today, [{ logged_at: earlier, points: 18 }],
      new Set([earlier, monday]), [], new Map([[earlier, 0], [monday, 8000]])))
      .toMatchObject({ averagePoints: 18, loggedDays: 1, steps: 0, sleepMinutes: null });
  });
});

describe('sviter och milstolpar', () => {
  it('behåller förra veckans svit under innevarande vecka och bryter den vid uppehåll', () => {
    expect(progressStreak(today, ['2026-12-02', '2026-12-12', '2026-12-12'])).toBe(2);
    expect(progressStreak(today, ['2026-12-02', thursday, nextWeek])).toBe(1);
    expect(progressStreak(today, ['2026-12-02', nextWeek])).toBe(0);
    expect(progressStreak('2027-01-01', ['2026-12-27', '2026-12-28'])).toBe(2);
  });

  it('behåller uppnådda viktmilstolpar vid senare viktuppgång och summerar utepass', () => {
    const training = Array.from({ length: 10 }, () => ({ date: monday, seconds: 600, training: true as const }));
    const outdoor = [{ date: thursday, seconds: 1000, outdoorMeters: 2499 }, { date: thursday, seconds: 1500, outdoorMeters: 2501 }];
    expect(progressMilestones([{ date: monday, value: 95 }, { date: thursday, value: 101 }], 100, [...training, ...outdoor]))
      .toEqual({ firstKilo: true, fivePercent: true, tenSessions: true, fiveKm: true });
    expect(progressMilestones([{ date: thursday, value: 100 }], 100, [...training.slice(1), outdoor[0]]))
      .toEqual({ firstKilo: false, fivePercent: false, tenSessions: false, fiveKm: false });
    expect(progressMilestones([], null, []).firstKilo).toBe(false);
  });
});
